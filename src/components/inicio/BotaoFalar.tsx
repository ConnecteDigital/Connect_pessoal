'use client'

import { Mic } from 'lucide-react'
import { useApp } from '@/components/shell/AppShell'

/** Atalho do topo: abre direto gravando ("gastei 100 de gasolina…"). */
export function BotaoFalar() {
  const { abrirLancar } = useApp()
  return (
    <button
      onClick={() => abrirLancar({ audio: true })}
      aria-label="Lançar falando"
      className="toque grid size-10 place-items-center rounded-full bg-surface text-primary-ink shadow-sombra"
    >
      <Mic size={19} strokeWidth={2.3} />
    </button>
  )
}
