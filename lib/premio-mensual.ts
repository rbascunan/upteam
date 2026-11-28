export const PREMIO_MENSUAL_CONTRATO = "CAO4LET7YA3KH3HXEECREMR3QUPBYNMNGVVWLYJHWFK6UJE3IVTPAFSH"
export const PREMIO_MENSUAL_MONTO_XLM = 10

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

export function periodoDe(fecha: Date) {
  return fecha.getFullYear() * 100 + fecha.getMonth() + 1
}

export function etiquetaPeriodo(periodo: number) {
  const fecha = new Date(Math.floor(periodo / 100), (periodo % 100) - 1, 1)
  const texto = fecha.toLocaleDateString("es", { month: "long", year: "numeric" })
  return texto.charAt(0).toUpperCase() + texto.slice(1)
}
