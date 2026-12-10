"use client"

import { useState } from "react"
import useSWR from "swr"
import { ArrowUpRight, Check, FileCode2, Loader2, Send, Trophy, Upload } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Chip, IconBox, Panel, PanelHeader } from "@/components/shared/ui-bits"
import { SimpleSelect } from "@/components/shared/simple-select"
import { aprobarPremioMensual, cargarRankingDelMes, consultarPremioMensual, pagarPremioMensual } from "@/app/actions/premio-mensual"
import { abreviarHash, urlCuenta, urlTransaccion } from "@/lib/stellar"
import { useDatos } from "@/lib/store"
import { etiquetaPeriodo, periodoDe, PREMIO_MENSUAL_CONTRATO, PREMIO_MENSUAL_MONEDA, PREMIO_MENSUAL_MONTO, urlContrato, type ResultadoContrato } from "@/lib/premio-mensual"

type Paso = "cargar" | "aprobar" | "pagar"

function ultimosPeriodos(cantidad: number) {
  const hoy = new Date()
  return Array.from({ length: cantidad }, (_, i) => periodoDe(new Date(hoy.getFullYear(), hoy.getMonth() - i, 1)))
}

export function PremioMensualPanel({ editable }: { editable: boolean }) {
  const { embajadores } = useDatos()
  const periodos = ultimosPeriodos(6)
  const [periodo, setPeriodo] = useState(periodos[1])
  const [enCurso, setEnCurso] = useState<Paso | null>(null)
  const [ultimaTx, setUltimaTx] = useState<string | null>(null)
  const { data: estado, isLoading, mutate } = useSWR(["premio-mensual", periodo], () => consultarPremioMensual(periodo))

  const ganador = estado?.ganador ? embajadores.find((e) => e.wallet === estado.ganador) : null
  const pagable = estado ? Date.now() >= estado.pagableDesde : false

  async function ejecutar(paso: Paso, accion: () => Promise<ResultadoContrato & { cargados?: number }>) {
    setEnCurso(paso)
    const r = await accion()
    setEnCurso(null)
    if (!r.ok) {
      toast.error(r.error)
      return
    }
    setUltimaTx(r.txHash)
    toast.success(
      paso === "cargar" ? `Se cargaron ${r.cargados} integrantes en el contrato` : paso === "aprobar" ? "Premio aprobado on-chain" : `Premio de ${PREMIO_MENSUAL_MONTO} ${PREMIO_MENSUAL_MONEDA} pagado al ganador`,
    )
    mutate()
  }

  return (
    <Panel className="mb-5">
      <PanelHeader
        titulo="Premio mensual automático"
        descripcion={`Un contrato Soroban en Stellar Testnet guarda el ranking del mes y paga ${PREMIO_MENSUAL_MONTO} ${PREMIO_MENSUAL_MONEDA} al integrante con más puntos, desde el día 10 del mes siguiente.`}
        acciones={
          <div className="w-44">
            <SimpleSelect
              value={String(periodo)}
              onChange={(v) => setPeriodo(Number(v))}
              ariaLabel="Mes del premio"
              opciones={periodos.map((p) => ({ value: String(p), label: etiquetaPeriodo(p) }))}
            />
          </div>
        }
      />

      <div className="grid gap-4 lg:grid-cols-[1fr_auto]">
        <div className="flex items-center gap-4 rounded-2xl bg-muted/50 p-4">
          <IconBox icon={Trophy} tono={estado?.pagado ? "success" : "primary"} />
          <div className="min-w-0 flex-1">
            {isLoading ? (
              <p className="text-sm text-muted-foreground">Consultando el contrato…</p>
            ) : !estado?.ganador ? (
              <>
                <p className="font-medium text-foreground">Sin ranking cargado</p>
                <p className="text-sm text-muted-foreground">Carga los puntos del mes para que el contrato elija al ganador.</p>
              </>
            ) : (
              <>
                <p className="truncate font-medium text-foreground">
                  {ganador?.nombre ?? "Ganador"} · {estado.puntosGanador} pts
                </p>
                <a href={urlCuenta(estado.ganador)} target="_blank" rel="noreferrer" className="font-mono text-xs text-primary hover:underline">
                  {abreviarHash(estado.ganador, 6, 6)}
                </a>
              </>
            )}
          </div>
          {estado && (
            <div className="flex flex-wrap justify-end gap-2">
              <Chip tono={estado.aprobado ? "primary" : "orange"}>{estado.aprobado ? "Aprobado" : "Sin aprobar"}</Chip>
              {estado.pagado && <Chip tono="success">Pagado</Chip>}
            </div>
          )}
        </div>

        {editable && (
          <div className="flex flex-wrap items-center gap-2">
            <Button variant="outline" className="h-10 rounded-xl" disabled={!!enCurso || !!estado?.aprobado} onClick={() => ejecutar("cargar", () => cargarRankingDelMes(periodo))}>
              {enCurso === "cargar" ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <Upload className="size-4" aria-hidden />}
              Cargar puntos
            </Button>
            <Button variant="outline" className="h-10 rounded-xl" disabled={!!enCurso || !estado?.ganador || estado.aprobado} onClick={() => ejecutar("aprobar", () => aprobarPremioMensual(periodo))}>
              {enCurso === "aprobar" ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <Check className="size-4" aria-hidden />}
              Aprobar
            </Button>
            <Button
              className="h-10 rounded-xl glow-primary"
              disabled={!!enCurso || !estado?.aprobado || estado.pagado || !pagable}
              title={estado && !pagable ? `Disponible desde ${new Date(estado.pagableDesde).toLocaleDateString("es")}` : undefined}
              onClick={() => ejecutar("pagar", () => pagarPremioMensual(periodo))}
            >
              {enCurso === "pagar" ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <Send className="size-4" aria-hidden />}
              Pagar premio
            </Button>
          </div>
        )}
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-muted-foreground">
        <a href={urlContrato()} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 hover:text-primary">
          <FileCode2 className="size-3.5" aria-hidden />
          Contrato {abreviarHash(PREMIO_MENSUAL_CONTRATO, 4, 4)}
          <ArrowUpRight className="size-3" aria-hidden />
        </a>
        {estado && !estado.pagado && <span>Pagable desde el {new Date(estado.pagableDesde).toLocaleDateString("es")}</span>}
        {ultimaTx && (
          <a href={urlTransaccion(ultimaTx)} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 hover:text-primary">
            Última transacción {abreviarHash(ultimaTx)}
            <ArrowUpRight className="size-3" aria-hidden />
          </a>
        )}
      </div>
    </Panel>
  )
}
