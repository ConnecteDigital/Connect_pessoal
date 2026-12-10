'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { m } from 'motion/react'
import { CalendarDays, ChartNoAxesColumn, House, Layers, Plus } from 'lucide-react'

const ABAS = [
  { href: '/', rotulo: 'Início', Icone: House },
  { href: '/agenda', rotulo: 'Agenda', Icone: CalendarDays },
  null,
  { href: '/contas', rotulo: 'Contas', Icone: Layers },
  { href: '/balanco', rotulo: 'Balanço', Icone: ChartNoAxesColumn },
] as const

/** Barra de abas de vidro, flutuando sobre o conteúdo, com o "+" no meio. */
export function TabBar({ aoLancar }: { aoLancar: () => void }) {
  const path = usePathname()
  // os cartões abrem a partir do Início
  const ativa = (href: string) => (href === '/' ? path === '/' || path.startsWith('/cartoes') : path.startsWith(href))

  return (
    <nav
      className="fixed inset-x-0 z-40 mx-auto flex max-w-[440px] px-4"
      style={{ bottom: 'calc(env(safe-area-inset-bottom) + 8px)' }}
      aria-label="Navegação"
    >
      <div className="vidro flex h-[66px] w-full items-center justify-between rounded-[30px] border border-[var(--vidro-borda)] px-2 shadow-flutua">
        {ABAS.map((a) => {
          if (!a) {
            return (
              <button
                key="lancar"
                onClick={aoLancar}
                aria-label="Lançar gasto ou entrada"
                className="toque relative -mt-1 grid size-[54px] shrink-0 place-items-center rounded-full bg-primary text-on-primary shadow-[0_10px_24px_-8px_rgba(249,115,22,0.75)]"
              >
                <Plus size={28} strokeWidth={2.6} />
              </button>
            )
          }
          const on = ativa(a.href)
          return (
            <Link
              key={a.href}
              href={a.href}
              className={`relative flex h-[54px] flex-1 flex-col items-center justify-center gap-[3px] rounded-[22px] transition-colors ${on ? 'text-primary-ink' : 'text-soft'}`}
              aria-current={on ? 'page' : undefined}
            >
              {on && (
                <m.span
                  layoutId="aba-ativa"
                  className="absolute inset-x-1 inset-y-0 rounded-[22px] bg-primary-soft"
                  transition={{ type: 'spring', damping: 30, stiffness: 400 }}
                />
              )}
              <a.Icone size={23} strokeWidth={on ? 2.4 : 2} className="relative" />
              <span className="relative text-[10.5px] font-semibold tracking-normal">{a.rotulo}</span>
            </Link>
          )
        })}
      </div>
    </nav>
  )
}
