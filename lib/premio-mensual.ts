export const PREMIO_MENSUAL_CONTRATO = "CCRVNLZJLVPRIVYRWYK7APUCT76LBCHDW7F3AWYODIT4UQ3WQLJUIM4A"
export const PREMIO_MENSUAL_LEDGER_DESPLIEGUE = 6169123
export const PREMIO_MENSUAL_MONTO = 10
export const PREMIO_MENSUAL_MONEDA = "USDC"
export const USDC_TESTNET_SAC = "CBIELTK6YBZJU5UP2WWQEUCYKLPU6AUNZ2BQ4WWFEIE3USCIHMXQDAMA"

export type ResultadoContrato = { ok: true; txHash: string } | { ok: false; error: string }

export interface EstadoPremioMensual {
  ganador: string | null
  puntosGanador: number
  aprobado: boolean
  pagado: boolean
  pagableDesde: number
}

export function urlContrato(id: string = PREMIO_MENSUAL_CONTRATO) {
  return `https://stellar.expert/explorer/testnet/contract/${id}`
}

export function urlTx(hash: string) {
  return `https://stellar.expert/explorer/testnet/tx/${hash}`
}

export function urlCuenta(cuenta: string) {
  return `https://stellar.expert/explorer/testnet/account/${cuenta}`
}

export function periodoDe(fecha: Date) {
  return fecha.getFullYear() * 100 + fecha.getMonth() + 1
}

export function etiquetaPeriodo(periodo: number) {
  const fecha = new Date(Math.floor(periodo / 100), (periodo % 100) - 1, 1)
  const texto = fecha.toLocaleDateString("es", { month: "long", year: "numeric" })
  return texto.charAt(0).toUpperCase() + texto.slice(1)
}
