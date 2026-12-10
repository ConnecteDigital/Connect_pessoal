import Link from 'next/link'
import { ChevronRight } from 'lucide-react'

/** Título de seção com link opcional à direita ("Ver tudo"). */
export function Secao({ titulo, href, extra, children, className = '' }: {
  titulo: string
  href?: string
  extra?: React.ReactNode
  children: React.ReactNode
  className?: string
}) {
  return (
    <section className={className}>
      <div className="mb-2.5 flex items-end justify-between px-1">
        <h2 className="text-[21px] font-bold tracking-tight">{titulo}</h2>
        {href ? (
          <Link href={href} className="toque flex items-center gap-0.5 text-[15px] font-medium text-primary-ink">
            {extra ?? 'Ver tudo'} <ChevronRight size={16} strokeWidth={2.4} />
          </Link>
        ) : extra}
      </div>
      {children}
    </section>
  )
}
