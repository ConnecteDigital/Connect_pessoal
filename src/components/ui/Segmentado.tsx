'use client'

import { m } from 'motion/react'
import { useId } from 'react'

/** Controle segmentado do iOS: a pílula desliza até a opção escolhida. */
export function Segmentado<T extends string>({ opcoes, valor, aoMudar, className = '' }: {
  opcoes: { valor: T; rotulo: React.ReactNode }[]
  valor: T
  aoMudar: (v: T) => void
  className?: string
}) {
  const id = useId()
  return (
    <div className={`flex rounded-[12px] bg-chip p-[3px] ${className}`} role="tablist">
      {opcoes.map((o) => {
        const ativo = o.valor === valor
        return (
          <button
            key={o.valor}
            role="tab"
            aria-selected={ativo}
            onClick={() => aoMudar(o.valor)}
            className={`relative flex-1 rounded-[9px] px-2 py-[7px] text-[14px] font-semibold transition-colors ${ativo ? 'text-fg' : 'text-soft'}`}
          >
            {ativo && (
              <m.span
                layoutId={`seg-${id}`}
                className="absolute inset-0 rounded-[9px] bg-surface shadow-[0_2px_8px_rgba(0,0,0,0.12)]"
                transition={{ type: 'spring', damping: 30, stiffness: 420 }}
              />
            )}
            <span className="relative">{o.rotulo}</span>
          </button>
        )
      })}
    </div>
  )
}
