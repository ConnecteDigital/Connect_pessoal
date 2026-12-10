'use client'

import Link from 'next/link'
import { m } from 'motion/react'
import { nomeMes, type Iso } from '@/lib/domain/datas'
import { reaisCurto } from '@/lib/domain/dinheiro'

/**
 * Entrou × saiu, mês a mês: duas barras por mês (verde = entrou, laranja =
 * saiu). O mês escolhido fica aceso; tocar num mês abre o balanço dele.
 */
export function BarrasMeses({ meses, selecionado, pronto = true }: {
  meses: { mes: Iso; entradas: number; saidas: number }[]
  selecionado: Iso
  pronto?: boolean
}) {
  const max = Math.max(1, ...meses.flatMap((x) => [Number(x.entradas), Number(x.saidas)]))
  const ALT = 132
  return (
    <div>
      <div className="flex items-end justify-between gap-1.5" style={{ height: ALT + 22 }}>
        {meses.map((x, i) => {
          const sel = x.mes.slice(0, 7) === selecionado.slice(0, 7)
          const hE = Math.max(3, (Number(x.entradas) / max) * ALT)
          const hS = Math.max(3, (Number(x.saidas) / max) * ALT)
          return (
            <Link key={x.mes} href={`/balanco?mes=${x.mes.slice(0, 7)}`} replace scroll={false} className={`flex flex-1 flex-col items-center gap-1.5 transition-opacity ${sel ? '' : 'opacity-45'}`}>
              <div className="flex items-end gap-[3px]" style={{ height: ALT }}>
                <m.span className="w-[9px] rounded-full bg-positive" initial={{ height: 0 }} animate={pronto ? { height: hE } : undefined} transition={{ type: 'spring', damping: 20, stiffness: 120, delay: 0.1 + i * 0.06 }} />
                <m.span className="w-[9px] rounded-full bg-primary" initial={{ height: 0 }} animate={pronto ? { height: hS } : undefined} transition={{ type: 'spring', damping: 20, stiffness: 120, delay: 0.14 + i * 0.06 }} />
              </div>
              <span className={`text-[11.5px] font-semibold uppercase ${sel ? 'text-fg' : 'text-faint'}`}>{nomeMes(x.mes, true).split('/')[0]}</span>
            </Link>
          )
        })}
      </div>
      <div className="mt-2 flex justify-center gap-4 text-[12.5px] text-soft">
        <span className="flex items-center gap-1.5"><span className="size-2 rounded-full bg-positive" /> Entrou</span>
        <span className="flex items-center gap-1.5"><span className="size-2 rounded-full bg-primary" /> Saiu</span>
        <span className="text-faint">máx. {reaisCurto(max)}</span>
      </div>
    </div>
  )
}
