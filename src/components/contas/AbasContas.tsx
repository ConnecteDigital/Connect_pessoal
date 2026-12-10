'use client'

import { useRouter } from 'next/navigation'
import { useTransition } from 'react'
import { Segmentado } from '@/components/ui/Segmentado'

export type AbaContas = 'fixas' | 'parceladas' | 'entradas'

export function AbasContas({ ativa }: { ativa: AbaContas }) {
  const router = useRouter()
  const [, start] = useTransition()
  return (
    <Segmentado
      opcoes={[{ valor: 'fixas', rotulo: 'Fixas' }, { valor: 'parceladas', rotulo: 'Parceladas' }, { valor: 'entradas', rotulo: 'Entradas' }]}
      valor={ativa}
      aoMudar={(v) => start(() => router.replace(`/contas?ver=${v}`, { scroll: false }))}
    />
  )
}
