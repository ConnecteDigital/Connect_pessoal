'use client'

import Link from 'next/link'
import { ChevronRight } from 'lucide-react'
import { AreaDivida } from '@/components/graficos/AreaDivida'
import { Dinheiro } from '@/components/ui/Dinheiro'
import { useApp } from '@/components/shell/AppShell'
import { nomeMes, type Iso } from '@/lib/domain/datas'
import { reais } from '@/lib/domain/dinheiro'

/** Quanto deve no total (parcelas e financiamentos) e como isso cai mês a mês. */
export function Divida({ total, pontos, terminaEm }: { total: number; pontos: { mes: Iso; divida: number }[]; terminaEm: Iso | null }) {
  const { pronto } = useApp()
  const cai = pontos.length > 1 ? pontos[0].divida - pontos[1].divida : 0
  return (
    <Link href="/contas?ver=parceladas" className="toque folha block p-4">
      <div className="flex items-start justify-between">
        <div>
          <p className="text-[14px] font-medium text-soft">Dívida total</p>
          <Dinheiro valor={total} contar pausado={!pronto} atraso={0.4} className="text-[30px] font-bold tracking-tight" />
        </div>
        <ChevronRight size={20} className="mt-1 text-faint" />
      </div>
      <p className="text-[13.5px] text-soft">
        {total > 0
          ? <>{cai > 0 && <>cai <b className="num font-semibold text-positive">{reais(cai)}</b> no mês que vem · </>}{terminaEm ? `livre em ${nomeMes(terminaEm, true)}` : ''}</>
          : 'Nenhuma parcela em aberto. Livre!'}
      </p>
      {total > 0 && <div className="mt-3"><AreaDivida pontos={pontos} pronto={pronto} /></div>}
    </Link>
  )
}
