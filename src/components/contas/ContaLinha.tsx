import Link from 'next/link'
import { ChevronRight } from 'lucide-react'
import type { CompromissoView } from '@/lib/types'
import { dataCurta, nomeMes } from '@/lib/domain/datas'
import { IconeCategoria } from '@/components/ui/IconeCategoria'
import { Dinheiro } from '@/components/ui/Dinheiro'

/** Uma conta na lista: fixa (todo dia X), parcelada (barra de progresso) ou entrada. */
export function ContaLinha({ c }: { c: CompromissoView }) {
  const parcelada = c.tipo === 'parcelada'
  const total = (c.num_parcelas ?? 0)
  const pagas = c.parcelas_pagas
  const pct = parcelada && total ? pagas / total : 0
  const sub = parcelada
    ? `${pagas} de ${total} pagas${c.termina_em ? ` · até ${nomeMes(c.termina_em, true)}` : ''}`
    : c.tipo === 'fixa'
      ? c.situacao === 'encerrada' ? 'encerrada' : `todo dia ${c.dia_vencimento}${c.cartao ? ` · ${c.cartao}` : ''}`
      : c.proximo_vencimento ? `vence ${dataCurta(c.proximo_vencimento)}` : c.situacao === 'quitada' ? 'paga' : ''
  const entrada = c.natureza === 'entrada'

  return (
    <Link href={`/contas/${c.id}`} className="toque flex items-center gap-3 px-4 py-3">
      <IconeCategoria icone={c.categoria_icone} cor={c.categoria_cor} tamanho={40} />
      <div className="min-w-0 flex-1">
        <div className="flex items-baseline justify-between gap-2">
          <p className={`truncate text-[16px] font-semibold ${c.situacao !== 'ativa' ? 'text-soft' : ''}`}>{c.descricao}</p>
          <Dinheiro valor={c.valor_parcela} sinal={entrada ? '+' : undefined} className={`shrink-0 text-[16px] font-semibold ${entrada ? 'text-positive' : ''}`} />
        </div>
        <div className="flex items-baseline justify-between gap-2">
          <p className="truncate text-[13px] text-soft">{sub}</p>
          {parcelada && c.valor_aberto > 0 && <p className="num shrink-0 text-[12.5px] text-faint">falta <Dinheiro valor={c.valor_aberto} centavos={false} /></p>}
        </div>
        {parcelada && (
          <div className="mt-2 h-[5px] overflow-hidden rounded-full bg-chip">
            <div className="h-full rounded-full bg-primary" style={{ width: `${Math.max(2, pct * 100)}%` }} />
          </div>
        )}
      </div>
      <ChevronRight size={18} className="shrink-0 text-faint" />
    </Link>
  )
}
