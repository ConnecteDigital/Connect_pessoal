'use client'

import { ReguaMes } from './ReguaMes'
import { useApp } from '@/components/shell/AppShell'
import type { ParcelaView } from '@/lib/types'
import type { Iso } from '@/lib/domain/datas'

export function ReguaDoMes({ hoje, parcelas }: { hoje: Iso; parcelas: ParcelaView[] }) {
  const { pronto } = useApp()
  return <ReguaMes hoje={hoje} parcelas={parcelas} pronto={pronto} />
}
