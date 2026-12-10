'use client'

import { BarraCategorias } from '@/components/graficos/BarraCategorias'
import { useApp } from '@/components/shell/AppShell'
import type { GastoCategoria } from '@/lib/types'

export function CategoriasDoMes({ itens }: { itens: GastoCategoria[] }) {
  const { pronto } = useApp()
  return <BarraCategorias itens={itens} pronto={pronto} limite={4} />
}
