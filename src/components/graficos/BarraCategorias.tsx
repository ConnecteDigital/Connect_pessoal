'use client'

import { m } from 'motion/react'
import type { GastoCategoria } from '@/lib/types'
import { IconeCategoria } from '@/components/ui/IconeCategoria'
import { Dinheiro } from '@/components/ui/Dinheiro'

/**
 * Para onde foi o dinheiro: uma barra única dividida por categoria (como o
 * "armazenamento" do iPhone) + a lista das maiores.
 */
export function BarraCategorias({ itens, pronto = true, limite = 5 }: { itens: GastoCategoria[]; pronto?: boolean; limite?: number }) {
  const lista = itens.filter((c) => Number(c.total) > 0).sort((a, b) => Number(b.total) - Number(a.total))
  const total = lista.reduce((s, c) => s + Number(c.total), 0)
  if (!total) return <p className="py-6 text-center text-[15px] text-soft">Sem gastos neste mês ainda.</p>
  const principais = lista.slice(0, limite)
  const outros = lista.slice(limite).reduce((s, c) => s + Number(c.total), 0)

  return (
    <div>
      <div className="flex h-3.5 w-full gap-[3px] overflow-hidden rounded-full">
        {principais.map((c, i) => (
          <m.span
            key={c.categoria_id ?? i}
            className="h-full rounded-[3px] first:rounded-l-full last:rounded-r-full"
            style={{ background: c.cor ?? '#a8a29e' }}
            initial={{ flexGrow: 0.0001 }}
            animate={pronto ? { flexGrow: Number(c.total) } : undefined}
            transition={{ type: 'spring', damping: 26, stiffness: 120, delay: 0.1 + i * 0.06 }}
          />
        ))}
        {outros > 0 && (
          <m.span className="h-full rounded-r-full bg-line-strong" initial={{ flexGrow: 0.0001 }} animate={pronto ? { flexGrow: outros } : undefined} transition={{ type: 'spring', damping: 26, stiffness: 120, delay: 0.4 }} />
        )}
      </div>
      <ul className="mt-3.5 space-y-2.5">
        {principais.map((c, i) => {
          const pct = Math.round((Number(c.total) / total) * 100)
          return (
            <m.li
              key={c.categoria_id ?? i}
              className="flex items-center gap-3"
              initial={{ opacity: 0, x: -8 }}
              animate={pronto ? { opacity: 1, x: 0 } : undefined}
              transition={{ delay: 0.2 + i * 0.05 }}
            >
              <IconeCategoria icone={c.icone} cor={c.cor} tamanho={34} />
              <span className="min-w-0 flex-1 truncate text-[15px] font-medium">{c.categoria ?? 'Sem categoria'}</span>
              <span className="text-[13px] text-faint">{pct}%</span>
              <Dinheiro valor={c.total} className="w-[104px] text-right text-[15px] font-semibold" />
            </m.li>
          )
        })}
      </ul>
    </div>
  )
}
