import { ArrowDownLeft, ArrowUpRight, ExternalLink } from "lucide-react"
import type { EstadoTransparencia, MovimientoFondos } from "@/lib/data/transparencia"
import { PREMIO_MENSUAL_CONTRATO, PREMIO_MENSUAL_MONEDA, PREMIO_MENSUAL_MONTO, etiquetaPeriodo, urlContrato, urlCuenta, urlTx } from "@/lib/premio-mensual"

const formatoMonto = new Intl.NumberFormat("es", { minimumFractionDigits: 2, maximumFractionDigits: 2 })
const formatoFecha = new Intl.DateTimeFormat("es", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" })

function acortar(valor: string) {
  return `${valor.slice(0, 4)}…${valor.slice(-5)}`
}

export function TransparenciaView({ estado }: { estado: EstadoTransparencia }) {
  const fondeado = estado.movimientos.filter((m) => m.tipo === "fondeo").reduce((s, m) => s + m.monto, 0)
  const pagado = estado.movimientos.filter((m) => m.tipo === "pago").reduce((s, m) => s + m.monto, 0)

  return (
    <div className="flex flex-col gap-6">
      <section className="flex flex-col gap-2">
        <h1 className="text-balance text-2xl font-semibold tracking-tight sm:text-3xl">¿Dónde está el dinero del premio?</h1>
        <p className="max-w-2xl text-pretty leading-relaxed text-muted-foreground">
          Los patrocinadores depositan {PREMIO_MENSUAL_MONEDA} en un contrato Soroban. El contrato guarda los fondos y sólo paga{" "}
          {PREMIO_MENSUAL_MONTO} {PREMIO_MENSUAL_MONEDA} por mes al embajador con más StellarPoints, después de la aprobación de la
          administradora. Nadie puede sacar el dinero para otra cosa.
        </p>
      </section>

      <section aria-label="Resumen de fondos" className="grid gap-4 sm:grid-cols-3">
        <div className="flex flex-col gap-1 rounded-2xl border bg-card p-5 text-card-foreground">
          <p className="text-sm text-muted-foreground">Saldo en el contrato</p>
          <p className="text-3xl font-semibold tabular-nums">
            {estado.saldo === null ? "—" : formatoMonto.format(estado.saldo)}{" "}
            <span className="text-base font-medium text-muted-foreground">{PREMIO_MENSUAL_MONEDA}</span>
          </p>
          <p className="text-xs text-muted-foreground">Leído en vivo de Stellar Testnet</p>
        </div>
        <div className="flex flex-col gap-1 rounded-2xl border bg-card p-5 text-card-foreground">
          <p className="text-sm text-muted-foreground">Entradas (fondeos)</p>
          <p className="text-2xl font-semibold tabular-nums">+{formatoMonto.format(fondeado)}</p>
        </div>
        <div className="flex flex-col gap-1 rounded-2xl border bg-card p-5 text-card-foreground">
          <p className="text-sm text-muted-foreground">Salidas (premios pagados)</p>
          <p className="text-2xl font-semibold tabular-nums">−{formatoMonto.format(pagado)}</p>
        </div>
      </section>

      <section aria-labelledby="titulo-movimientos" className="flex flex-col gap-3 rounded-2xl border bg-card p-5 text-card-foreground">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 id="titulo-movimientos" className="text-lg font-semibold">
            Movimientos
          </h2>
          <a href={urlContrato()} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-primary">
            Contrato {acortar(PREMIO_MENSUAL_CONTRATO)}
            <ExternalLink className="size-3.5" aria-hidden />
          </a>
        </div>
        {estado.movimientos.length === 0 ? (
          <p className="py-6 text-center text-sm text-muted-foreground">Todavía no hay movimientos en los últimos días.</p>
        ) : (
          <ul className="flex flex-col divide-y">
            {estado.movimientos.map((m) => (
              <FilaMovimiento key={m.id} movimiento={m} />
            ))}
          </ul>
        )}
        <p className="text-xs text-muted-foreground">El RPC público de Testnet guarda los eventos de los últimos 7 días. El historial completo está en Stellar Expert.</p>
      </section>
    </div>
  )
}

function FilaMovimiento({ movimiento: m }: { movimiento: MovimientoFondos }) {
  const esFondeo = m.tipo === "fondeo"
  const Icono = esFondeo ? ArrowDownLeft : ArrowUpRight
  return (
    <li className="flex flex-wrap items-center justify-between gap-3 py-3">
      <div className="flex min-w-0 items-center gap-3">
        <span className={`inline-flex size-9 shrink-0 items-center justify-center rounded-full ${esFondeo ? "bg-primary/10 text-primary" : "bg-muted text-foreground"}`}>
          <Icono className="size-4" aria-hidden />
        </span>
        <div className="min-w-0">
          <p className="text-sm font-medium">{esFondeo ? "Fondeo de patrocinador" : `Premio pagado · ${m.periodo ? etiquetaPeriodo(m.periodo) : ""}`}</p>
          <p className="text-xs text-muted-foreground">
            {formatoFecha.format(new Date(m.fecha))} ·{" "}
            <a href={urlCuenta(m.cuenta)} target="_blank" rel="noreferrer" className="font-mono hover:text-primary">
              {acortar(m.cuenta)}
            </a>
          </p>
        </div>
      </div>
      <div className="flex items-center gap-3">
        <span className="font-semibold tabular-nums">
          {esFondeo ? "+" : "−"}
          {formatoMonto.format(m.monto)} {PREMIO_MENSUAL_MONEDA}
        </span>
        <a href={urlTx(m.txHash)} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-primary">
          Ver tx
          <ExternalLink className="size-3.5" aria-hidden />
        </a>
      </div>
    </li>
  )
}
