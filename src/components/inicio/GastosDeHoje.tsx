import type { ParcelaView } from '@/lib/types'
import { IconeCategoria } from '@/components/ui/IconeCategoria'
import { Dinheiro } from '@/components/ui/Dinheiro'
import { ROTULO_FORMA, type FormaPagamento } from '@/lib/domain/lancamento'
import { reais } from '@/lib/domain/dinheiro'

/** O que foi gasto hoje (no cartão também: entra na fatura, mas aparece aqui no dia). */
export function GastosDeHoje({ itens }: { itens: ParcelaView[] }) {
  return (
    <div className="folha divide-y divide-line overflow-hidden">
      {itens.map((p) => {
        const parcelas = p.total_parcelas && p.total_parcelas > 1 ? p.total_parcelas : null
        const como = p.cartao ? `cartão ${p.cartao}` : p.forma_pagamento ? ROTULO_FORMA[p.forma_pagamento as FormaPagamento] : null
        return (
          <div key={p.id} className="flex items-center gap-3 px-4 py-3">
            <IconeCategoria icone={p.categoria_icone} cor={p.categoria_cor} tamanho={40} />
            <div className="min-w-0 flex-1">
              <p className="truncate text-[16px] font-semibold">{p.descricao}</p>
              <p className="truncate text-[13px] text-soft">
                {[p.categoria, como, parcelas ? `${parcelas}x de ${reais(p.valor)}` : null].filter(Boolean).join(' · ')}
              </p>
            </div>
            <Dinheiro valor={parcelas ? Number(p.valor) * parcelas : p.valor_efetivo} className="text-[16px] font-semibold" />
          </div>
        )
      })}
    </div>
  )
}
