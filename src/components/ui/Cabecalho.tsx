import Link from 'next/link'
import { ChevronLeft } from 'lucide-react'

/** Título grande do iOS, com "voltar" opcional e ações à direita. */
export function Cabecalho({ titulo, sub, voltar, direita }: { titulo: React.ReactNode; sub?: React.ReactNode; voltar?: { href: string; rotulo: string }; direita?: React.ReactNode }) {
  return (
    <header className="pb-4 pt-2">
      <div className="flex h-10 items-center justify-between">
        {voltar ? (
          <Link href={voltar.href} className="toque -ml-1.5 flex items-center text-[17px] font-medium text-primary-ink">
            <ChevronLeft size={26} strokeWidth={2.4} /> {voltar.rotulo}
          </Link>
        ) : <span />}
        <div className="flex items-center gap-2">{direita}</div>
      </div>
      {titulo && <h1 className="mt-1 text-[34px] font-bold leading-tight tracking-[-0.03em]">{titulo}</h1>}
      {sub && <p className="mt-0.5 text-[15px] text-soft">{sub}</p>}
    </header>
  )
}
