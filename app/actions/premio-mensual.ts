"use server"

import { and, gte, lt } from "drizzle-orm"
import { Address, BASE_FEE, Contract, Keypair, nativeToScVal, Networks, rpc, scValToNative, TransactionBuilder, type xdr } from "@stellar/stellar-sdk"
import { db } from "@/lib/db"
import * as t from "@/lib/db/schema"
import { exigirUsuario } from "@/lib/session"
import { PREMIO_MENSUAL_CONTRATO, type EstadoPremioMensual, type ResultadoContrato } from "@/lib/premio-mensual"

const servidor = new rpc.Server("https://soroban-testnet.stellar.org")
const WALLET_REGEX = /^G[A-Z2-7]{55}$/

const ERRORES: Record<number, string> = {
  3: "Período inválido",
  4: "Puntos inválidos",
  5: "Ese integrante ya fue cargado este mes",
  6: "El mes ya fue aprobado; no se pueden cargar más puntos",
  7: "Todavía no hay ganador para este mes",
  8: "Primero hay que aprobar el premio",
  9: "El premio de este mes ya fue pagado",
  10: "El premio se puede pagar desde el día 10 del mes siguiente",
}

function obtenerKeypair() {
  const secreto = process.env.STELLAR_SECRET_KEY
  if (!secreto) throw new Error("Falta la variable de entorno STELLAR_SECRET_KEY")
  return Keypair.fromSecret(secreto)
}

function traducirError(e: unknown): string {
  const texto = e instanceof Error ? e.message : String(e)
  const codigo = texto.match(/Error\(Contract, #(\d+)\)/)?.[1]
  return codigo ? (ERRORES[Number(codigo)] ?? `Error del contrato #${codigo}`) : texto.slice(0, 200)
}

async function invocar(metodo: string, ...args: xdr.ScVal[]): Promise<string> {
  const kp = obtenerKeypair()
  const cuenta = await servidor.getAccount(kp.publicKey())
  const tx = new TransactionBuilder(cuenta, { fee: BASE_FEE, networkPassphrase: Networks.TESTNET })
    .addOperation(new Contract(PREMIO_MENSUAL_CONTRATO).call(metodo, ...args))
    .setTimeout(60)
    .build()
  const preparada = await servidor.prepareTransaction(tx)
  preparada.sign(kp)
  const envio = await servidor.sendTransaction(preparada)
  if (envio.status === "ERROR") throw new Error(`Envío rechazado: ${JSON.stringify(envio.errorResult)}`)
  const final = await servidor.pollTransaction(envio.hash, { attempts: 20 })
  if (final.status !== "SUCCESS") throw new Error(`Transacción ${final.status}`)
  return envio.hash
}

const u32 = (n: number) => nativeToScVal(n, { type: "u32" })

function rangoDelMes(periodo: number) {
  const anio = Math.floor(periodo / 100)
  const mes = periodo % 100
  const desde = `${anio}-${String(mes).padStart(2, "0")}-01`
  const sig = mes === 12 ? { a: anio + 1, m: 1 } : { a: anio, m: mes + 1 }
  const hasta = `${sig.a}-${String(sig.m).padStart(2, "0")}-01`
  return { desde, hasta }
}

export async function consultarPremioMensual(periodo: number): Promise<EstadoPremioMensual | null> {
  await exigirUsuario()
  const kp = obtenerKeypair()
  const cuenta = await servidor.getAccount(kp.publicKey())
  const tx = new TransactionBuilder(cuenta, { fee: BASE_FEE, networkPassphrase: Networks.TESTNET })
    .addOperation(new Contract(PREMIO_MENSUAL_CONTRATO).call("consultar", u32(periodo)))
    .setTimeout(30)
    .build()
  const sim = await servidor.simulateTransaction(tx)
  if (rpc.Api.isSimulationError(sim) || !sim.result) return null
  const valor = scValToNative(sim.result.retval) as null | {
    ganador: string | null
    puntos_ganador: bigint
    aprobado: boolean
    pagado: boolean
    pagable_desde: bigint
  }
  if (!valor) return null
  return {
    ganador: valor.ganador ?? null,
    puntosGanador: Number(valor.puntos_ganador),
    aprobado: valor.aprobado,
    pagado: valor.pagado,
    pagableDesde: Number(valor.pagable_desde) * 1000,
  }
}

export async function cargarRankingDelMes(periodo: number): Promise<ResultadoContrato & { cargados?: number }> {
  await exigirUsuario()
  try {
    const { desde, hasta } = rangoDelMes(periodo)
    const [lista, movs] = await Promise.all([
      db.select({ id: t.embajadores.id, wallet: t.embajadores.wallet }).from(t.embajadores),
      db
        .select({ embajadorId: t.movimientos.embajadorId, puntos: t.movimientos.puntos })
        .from(t.movimientos)
        .where(and(gte(t.movimientos.fecha, desde), lt(t.movimientos.fecha, hasta))),
    ])
    const totales = new Map<string, number>()
    for (const m of movs) totales.set(m.embajadorId, (totales.get(m.embajadorId) ?? 0) + m.puntos)

    const candidatos = lista
      .filter((e) => e.wallet && WALLET_REGEX.test(e.wallet) && (totales.get(e.id) ?? 0) > 0)
      .map((e) => ({ wallet: e.wallet as string, puntos: totales.get(e.id) as number }))
      .sort((a, b) => b.puntos - a.puntos)

    if (!candidatos.length) return { ok: false, error: "No hay integrantes con wallet y puntos en ese mes" }

    let cargados = 0
    let ultimoHash = ""
    for (const c of candidatos) {
      try {
        ultimoHash = await invocar("cargar_puntos", u32(periodo), new Address(c.wallet).toScVal(), nativeToScVal(c.puntos, { type: "i128" }))
        cargados++
      } catch (e) {
        const msg = traducirError(e)
        if (!msg.startsWith("Ese integrante ya fue cargado")) return { ok: false, error: msg }
      }
    }
    if (!cargados) return { ok: false, error: "Todos los integrantes de este mes ya estaban cargados" }
    return { ok: true, txHash: ultimoHash, cargados }
  } catch (e) {
    return { ok: false, error: traducirError(e) }
  }
}

export async function aprobarPremioMensual(periodo: number): Promise<ResultadoContrato> {
  await exigirUsuario()
  try {
    return { ok: true, txHash: await invocar("aprobar", u32(periodo)) }
  } catch (e) {
    return { ok: false, error: traducirError(e) }
  }
}

export async function pagarPremioMensual(periodo: number): Promise<ResultadoContrato> {
  await exigirUsuario()
  try {
    return { ok: true, txHash: await invocar("pagar", u32(periodo)) }
  } catch (e) {
    return { ok: false, error: traducirError(e) }
  }
}
