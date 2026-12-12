'use client'

import { Plus } from 'lucide-react'
import { useApp } from '@/components/shell/AppShell'
import type { AbaContas } from './AbasContas'

export function BotaoNovo({ aba }: { aba: AbaContas }) {
  const { abrirLancar } = useApp()
  const preset = aba === 'entradas' ? { natureza: 'entrada' as const, tipo: 'unica' as const } : aba === 'parceladas' ? { tipo: 'parcelada' as const } : { tipo: 'fixa' as const }
  return (
    <button onClick={() => abrirLancar(preset)} aria-label="Nova conta" className="toque grid size-9 place-items-center rounded-full bg-primary text-on-primary">
      <Plus size={20} strokeWidth={2.6} />
    </button>
  )
}
