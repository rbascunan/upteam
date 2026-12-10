import "server-only"
import { Account, Address, BASE_FEE, Contract, Keypair, Networks, rpc, scValToNative, TransactionBuilder } from "@stellar/stellar-sdk"
import { PREMIO_MENSUAL_CONTRATO, PREMIO_MENSUAL_LEDGER_DESPLIEGUE } from "@/lib/premio-mensual"

const servidor = new rpc.Server("https://soroban-testnet.stellar.org")
const DECIMALES = 10_000_000
// Ventana que el RPC público de Testnet conserva (unos 7 días de ledgers).
const VENTANA_LEDGERS = 110_000

export interface MovimientoFondos {
  id: string
  tipo: "fondeo" | "pago"
  cuenta: string
  monto: number
  fecha: string
  txHash: string
  periodo?: number
}

export interface EstadoTransparencia {
  saldo: number | null
  movimientos: MovimientoFondos[]
}

async function leerSaldo(): Promise<number | null> {
  // Simular no requiere firma: usamos una cuenta aleatoria sólo para armar la transacción.
  const cuenta = new Account(Keypair.random().publicKey(), "0")
  const tx = new TransactionBuilder(cuenta, { fee: BASE_FEE, networkPassphrase: Networks.TESTNET })
    .addOperation(new Contract(PREMIO_MENSUAL_CONTRATO).call("saldo"))
    .setTimeout(30)
    .build()
  const sim = await servidor.simulateTransaction(tx)
  if (rpc.Api.isSimulationError(sim) || !sim.result) return null
  return Number(scValToNative(sim.result.retval) as bigint) / DECIMALES
}

async function leerMovimientos(): Promise<MovimientoFondos[]> {
  const { sequence } = await servidor.getLatestLedger()
  const startLedger = Math.max(PREMIO_MENSUAL_LEDGER_DESPLIEGUE, sequence - VENTANA_LEDGERS)
  const { events } = await servidor.getEvents({
    startLedger,
    filters: [{ type: "contract", contractIds: [PREMIO_MENSUAL_CONTRATO] }],
    limit: 200,
  })

  const movimientos: MovimientoFondos[] = []
  for (const ev of events) {
    const [nombre, clave] = ev.topic.map((t) => scValToNative(t))
    const datos = scValToNative(ev.value) as { monto?: bigint; ganador?: string }
    if (datos.monto === undefined) continue
    const base = { id: ev.id, monto: Number(datos.monto) / DECIMALES, fecha: ev.ledgerClosedAt, txHash: ev.txHash }
    if (nombre === "fondeado") {
      movimientos.push({ ...base, tipo: "fondeo", cuenta: String(clave) })
    } else if (nombre === "premio_pagado" && datos.ganador) {
      movimientos.push({ ...base, tipo: "pago", cuenta: Address.fromString(String(datos.ganador)).toString(), periodo: Number(clave) })
    }
  }
  return movimientos.reverse()
}

export async function cargarTransparencia(): Promise<EstadoTransparencia> {
  const [saldo, movimientos] = await Promise.all([
    leerSaldo().catch(() => null),
    leerMovimientos().catch(() => [] as MovimientoFondos[]),
  ])
  return { saldo, movimientos }
}
