import type { Metadata } from "next"
import { ShieldCheck } from "lucide-react"
import { PiePagina } from "@/components/layout/pie-pagina"
import { TransparenciaView } from "@/components/transparencia/transparencia-view"
import { cargarTransparencia } from "@/lib/data/transparencia"

export const dynamic = "force-dynamic"

export const metadata: Metadata = {
  title: "Transparencia del premio mensual · UpTeam",
  description: "Saldo en USDC del contrato del premio mensual y cada fondeo y pago, verificables en Stellar Testnet.",
}

export default async function PaginaTransparencia() {
  const estado = await cargarTransparencia()

  return (
    <div className="flex min-h-dvh flex-col">
      <header className="border-b border-dashed">
        <div className="mx-auto flex w-full max-w-[1400px] items-center justify-between gap-4 px-4 py-4 sm:px-6 lg:px-8">
          <div className="flex min-w-0 items-center gap-3">
            <span className="inline-flex size-9 shrink-0 items-center justify-center rounded-xl bg-primary text-sm font-bold text-primary-foreground" aria-hidden>
              U
            </span>
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold">UpTeam</p>
              <p className="truncate text-xs text-muted-foreground">Transparencia del premio mensual</p>
            </div>
          </div>
          <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-muted px-3 py-1 text-xs font-medium text-muted-foreground">
            <ShieldCheck className="size-3.5" aria-hidden />
            Verificable on-chain
          </span>
        </div>
      </header>
      <main className="mx-auto w-full max-w-[1400px] flex-1 px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
        <TransparenciaView estado={estado} />
        <PiePagina className="mt-10 border-t border-dashed pt-4" />
      </main>
    </div>
  )
}
