'use client'

import { useMemo, useState, useTransition } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { m } from 'motion/react'
import { ChevronRight, CreditCard, Plus } from 'lucide-react'
import type { ResumoCartao } from '@/lib/domain/carteira'
import { dataCurta, hojeBrasil } from '@/lib/domain/datas'
import { reais } from '@/lib/domain/dinheiro'
import { pagarFatura } from '@/app/actions/parcelas'
import { CartaoVisual } from './CartaoVisual'
import { Dinheiro } from '@/components/ui/Dinheiro'
import { Sheet } from '@/components/ui/Sheet'
import { useToast } from '@/components/ui/Toast'
import { useApp } from '@/components/shell/AppShell'

/** Quanto de cada cartão de trás fica à mostra na pilha. */
const FAIXA = 66

/**
 * Carteira: os cartões empilhados como no Wallet do iPhone. O da frente
 * aparece inteiro; tocar na faixa de outro traz ele para a frente (com
 * mola). Tocar no da frente abre a fatura.
 */
export function Carteira({ cartoes }: { cartoes: ResumoCartao[] }) {
  const { pronto } = useApp()
  const router = useRouter()
  const [frente, setFrente] = useState(cartoes[0]?.id)
  const [pagando, setPagando] = useState<ResumoCartao | null>(null)
  const [enviando, start] = useTransition()
  const toast = useToast()

  // o da frente vai por último (fica por cima e inteiro)
  const ordem = useMemo(() => {
    const f = cartoes.find((c) => c.id === frente) ?? cartoes[0]
    return f ? [...cartoes.filter((c) => c.id !== f.id), f] : []
  }, [cartoes, frente])
  const atual = ordem[ordem.length - 1]

  if (!cartoes.length) {
    return (
      <Link href="/ajustes?novo=cartao" className="toque flex aspect-[2.6] w-full flex-col items-center justify-center gap-2 rounded-[22px] border-2 border-dashed border-line-strong text-soft">
        <span className="grid size-10 place-items-center rounded-full bg-chip"><Plus size={20} /></span>
        <span className="text-[15px] font-medium">Adicione seu cartão de crédito</span>
      </Link>
    )
  }

  const confirmarPagamento = () => {
    if (!pagando?.fechada) return
    const f = pagando.fechada
    start(async () => {
      const r = await pagarFatura(pagando.id, f.vencimento)
      setPagando(null)
      if (r.ok) toast(`Fatura do ${pagando.nome} paga`)
      else toast(r.erro, 'erro')
      router.refresh()
    })
  }

  return (
    <div>
      <div className="relative">
        {ordem.map((c, i) => {
          const naFrente = i === ordem.length - 1
          return (
            <m.button
              key={c.id}
              layout
              type="button"
              onClick={() => (naFrente ? router.push(`/cartoes/${c.id}`) : setFrente(c.id))}
              className="relative block w-full text-left"
              style={{ marginTop: i === 0 ? 0 : `calc(-63.05% + ${FAIXA}px)`, zIndex: i }}
              initial={{ y: 160 + i * 50, opacity: 0, rotate: -3 }}
              animate={pronto ? { y: 0, opacity: 1, rotate: 0 } : undefined}
              transition={{
                layout: { type: 'spring', damping: 30, stiffness: 300 },
                default: { type: 'spring', damping: 22, stiffness: 160, delay: 0.25 + i * 0.09 },
              }}
              whileTap={{ scale: 0.985 }}
              aria-label={naFrente ? `Abrir fatura do ${c.nome}` : `Mostrar ${c.nome}`}
            >
              <CartaoVisual c={c} brilhoAtraso={1.6 + i * 0.7} />
            </m.button>
          )
        })}
      </div>

      {atual && (
        <m.div
          key={atual.id}
          initial={{ opacity: 0, y: 8 }}
          animate={pronto ? { opacity: 1, y: 0 } : undefined}
          transition={{ duration: 0.35, delay: 0.1 }}
          className="folha mt-3 divide-y divide-line overflow-hidden"
        >
          {atual.fechada && (
            <div className="flex items-center gap-3 px-4 py-3.5">
              <span className="grid size-9 shrink-0 place-items-center rounded-full bg-negative-soft text-negative"><CreditCard size={18} /></span>
              <div className="min-w-0 flex-1">
                <p className="text-[15px] font-semibold">Fatura fechada</p>
                <p className="text-[13px] text-soft">vence {dataCurta(atual.fechada.vencimento)}</p>
              </div>
              <Dinheiro valor={atual.fechada.em_aberto} className="text-[17px] font-semibold" />
              <button onClick={() => setPagando(atual)} className="toque rounded-full bg-ink px-3.5 py-1.5 text-[14px] font-semibold text-on-ink">Pagar</button>
            </div>
          )}
          {!atual.fechada && atual.aberta.total === 0 && (
            <Link href={`/cartoes/${atual.id}?valor=1`} className="toque flex items-center gap-3 px-4 py-3.5">
              <span className="grid size-9 shrink-0 place-items-center rounded-full bg-chip text-primary-ink"><Plus size={18} strokeWidth={2.6} /></span>
              <div className="min-w-0 flex-1">
                <p className="text-[15px] font-semibold">Lançar valor da fatura</p>
                <p className="truncate text-[13px] text-soft">o que já está no {atual.nome} hoje</p>
              </div>
              <ChevronRight size={18} className="text-faint" />
            </Link>
          )}
          <Link href={`/cartoes/${atual.id}`} className="toque flex items-center gap-3 px-4 py-3.5">
            <span className="grid size-9 shrink-0 place-items-center rounded-full bg-primary-soft text-primary-ink"><CreditCard size={18} /></span>
            <div className="min-w-0 flex-1">
              <p className="text-[15px] font-semibold">Fatura aberta</p>
              <p className="truncate text-[13px] text-soft">{atual.aberta.itens} {atual.aberta.itens === 1 ? 'compra' : 'compras'} · fecha {dataCurta(atual.aberta.fechamento)} · vence {dataCurta(atual.aberta.vencimento)}</p>
            </div>
            <Dinheiro valor={atual.aberta.total} className="text-[17px] font-semibold" />
            <ChevronRight size={18} className="text-faint" />
          </Link>
        </m.div>
      )}

      <Sheet
        aberto={!!pagando}
        aoFechar={() => setPagando(null)}
        titulo="Pagar fatura"
        rodape={
          <button disabled={enviando} onClick={confirmarPagamento} className="toque h-[52px] w-full rounded-[16px] bg-primary text-[17px] font-semibold text-on-primary disabled:opacity-60">
            {enviando ? 'Pagando…' : `Pagar ${reais(pagando?.fechada?.em_aberto ?? 0)}`}
          </button>
        }
      >
        {pagando?.fechada && (
          <div className="pb-2 pt-1">
            <div className="mx-auto w-[86%]"><CartaoVisual c={pagando} /></div>
            <p className="mt-5 text-center text-[15px] text-soft">
              Fatura do <b className="font-semibold text-fg">{pagando.nome}</b> que {pagando.fechada.vencimento < hojeBrasil() ? 'venceu' : 'vence'} em {dataCurta(pagando.fechada.vencimento)},
              com {pagando.fechada.itens} {pagando.fechada.itens === 1 ? 'item' : 'itens'}. Todas as parcelas dela ficam pagas hoje.
            </p>
          </div>
        )}
      </Sheet>
    </div>
  )
}
