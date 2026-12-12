'use client'

import { useEffect, useRef, useState, useTransition } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { m } from 'motion/react'
import { CircleCheck, Plus } from 'lucide-react'
import type { Fatura, ParcelaView } from '@/lib/types'
import type { ResumoCartao } from '@/lib/domain/carteira'
import { dataCurta, nomeMes, partes, type Iso } from '@/lib/domain/datas'
import { reais } from '@/lib/domain/dinheiro'
import { rotuloParcela } from '@/lib/domain/parcelas'
import { pagarFatura } from '@/app/actions/parcelas'
import { lancarValorFatura } from '@/app/actions/lancamentos'
import { CampoValor } from '@/components/lancar/Lancar'
import { Cabecalho } from '@/components/ui/Cabecalho'
import { Revelar } from '@/components/ui/Revelar'
import { CartaoVisual } from '@/components/carteira/CartaoVisual'
import { IconeCategoria } from '@/components/ui/IconeCategoria'
import { Dinheiro } from '@/components/ui/Dinheiro'
import { Sheet } from '@/components/ui/Sheet'
import { useToast } from '@/components/ui/Toast'
import { useApp } from '@/components/shell/AppShell'

/**
 * Um cartão: o cartão desenhado em cima, os meses de fatura numa faixa que
 * rola de lado e as compras da fatura escolhida. Paga a fatura inteira.
 */
export function FaturaTela({ cartao, faturas, vencimentos, vencimento, itens, hoje, abrirValor = false }: {
  cartao: ResumoCartao
  faturas: Fatura[]
  vencimentos: Iso[]
  vencimento: Iso
  itens: ParcelaView[]
  hoje: Iso
  /** veio do atalho da carteira: já abre o "lançar valor da fatura" */
  abrirValor?: boolean
}) {
  const router = useRouter()
  const toast = useToast()
  const { abrirLancar } = useApp()
  const [pagando, setPagando] = useState(false)
  const [lancandoValor, setLancandoValor] = useState(abrirValor)
  const [cent, setCent] = useState(0)
  const [descricao, setDescricao] = useState('')
  const [enviando, start] = useTransition()
  const faixa = useRef<HTMLDivElement>(null)

  const f = faturas.find((x) => x.vencimento === vencimento)
  const total = Number(f?.total ?? 0)
  const emAberto = Number(f?.em_aberto ?? 0)
  const fechamento = f?.fechamento ?? cartao.aberta.fechamento
  const fechou = fechamento <= hoje
  const paga = !!f && f.paga
  const estado = paga ? 'Paga' : !fechou ? 'Aberta' : vencimento < hoje ? 'Vencida' : 'Fechada'

  // centraliza o mês escolhido na faixa
  useEffect(() => {
    faixa.current?.querySelector('[data-sel="1"]')?.scrollIntoView({ inline: 'center', block: 'nearest' })
  }, [])

  const pagar = () => start(async () => {
    const r = await pagarFatura(cartao.id, vencimento)
    setPagando(false)
    if (!r.ok) return toast(r.erro, 'erro')
    toast('Fatura paga')
    router.refresh()
  })

  const salvarValor = () => {
    if (!cent) return toast('Digite o valor da fatura', 'erro')
    start(async () => {
      const r = await lancarValorFatura({ cartao_id: cartao.id, vencimento, valor: cent / 100, descricao })
      if (!r.ok) return toast(r.erro, 'erro')
      toast(`Lançado na fatura de ${nomeMes(vencimento).split(' de ')[0]}`)
      setLancandoValor(false)
      setCent(0)
      setDescricao('')
      router.replace(`/cartoes/${cartao.id}?fatura=${vencimento}`, { scroll: false })
      router.refresh()
    })
  }

  return (
    <main className="pt-seguro pb-abas px-4">
      <Revelar>
        <Cabecalho voltar={{ href: '/', rotulo: 'Início' }} titulo="" direita={
          <button onClick={() => abrirLancar({ cartao_id: cartao.id })} className="toque rounded-full bg-surface px-3.5 py-1.5 text-[15px] font-semibold shadow-sombra">+ Compra</button>
        } />
      </Revelar>

      <m.div initial={{ opacity: 0, y: 30, rotateX: 18 }} animate={{ opacity: 1, y: 0, rotateX: 0 }} transition={{ type: 'spring', damping: 22, stiffness: 160 }} style={{ transformPerspective: 900 }} className="-mt-4">
        <CartaoVisual c={cartao} />
      </m.div>

      <Revelar ordem={1}>
        <div ref={faixa} className="sem-barra -mx-4 mt-5 flex snap-x gap-2 overflow-x-auto px-4">
          {vencimentos.map((v) => {
            const fx = faturas.find((x) => x.vencimento === v)
            const sel = v === vencimento
            const { mes } = partes(v)
            return (
              <Link
                key={v}
                href={`/cartoes/${cartao.id}?fatura=${v}`}
                replace
                scroll={false}
                data-sel={sel ? '1' : undefined}
                className={`toque relative shrink-0 snap-center rounded-[16px] px-3.5 py-2 text-center ${sel ? 'text-on-ink' : 'bg-surface'}`}
              >
                {sel && <m.span layoutId="fatura-sel" className="absolute inset-0 rounded-[16px] bg-ink" transition={{ type: 'spring', damping: 30, stiffness: 380 }} />}
                <span className="relative block text-[12px] font-semibold uppercase opacity-70">{nomeMes(v, true).split('/')[0]}{mes === 1 ? ` ${v.slice(2, 4)}` : ''}</span>
                <span className="num relative block text-[14px] font-semibold">{fx ? reais(fx.total).replace('R$ ', '') : '0,00'}</span>
                {fx?.paga && <span className="relative mx-auto mt-0.5 block size-1.5 rounded-full bg-positive" />}
              </Link>
            )
          })}
        </div>
      </Revelar>

      <Revelar ordem={2}>
        <div className="mt-5 px-1">
          <div className="flex items-center gap-2">
            <p className="text-[15px] font-medium text-soft">Fatura de {nomeMes(vencimento).split(' de ')[0]}</p>
            <span className={`rounded-full px-2 py-0.5 text-[12px] font-semibold ${paga ? 'bg-positive-soft text-positive' : estado === 'Vencida' ? 'bg-negative-soft text-negative' : estado === 'Fechada' ? 'bg-primary-soft text-primary-ink' : 'bg-chip text-soft'}`}>{estado}</span>
          </div>
          <Dinheiro valor={total} className="mt-0.5 block text-[42px] font-bold tracking-tight" />
          <p className="text-[14px] text-soft">
            {fechou ? 'fechou' : 'fecha'} {dataCurta(fechamento)} · vence {dataCurta(vencimento)}
            {!paga && emAberto > 0 && emAberto < total ? ` · falta ${reais(emAberto)}` : ''}
          </p>
        </div>

        {fechou && !paga && emAberto > 0 && (
          <button onClick={() => setPagando(true)} className="toque mt-4 h-[52px] w-full rounded-[16px] bg-primary text-[17px] font-semibold text-on-primary shadow-[0_12px_28px_-12px_rgba(249,115,22,0.9)]">
            Pagar fatura · {reais(emAberto)}
          </button>
        )}
        {paga && (
          <p className="mt-4 flex items-center justify-center gap-2 rounded-[16px] bg-positive-soft py-3 text-[15px] font-semibold text-positive"><CircleCheck size={18} /> Fatura paga</p>
        )}
        {!paga && (
          <button onClick={() => setLancandoValor(true)} className="toque folha mt-3 flex h-[52px] w-full items-center justify-center gap-2 text-[16px] font-semibold text-primary-ink">
            <Plus size={18} strokeWidth={2.6} /> Lançar valor da fatura
          </button>
        )}
      </Revelar>

      <Revelar ordem={3}>
        <h2 className="mb-2 mt-7 px-1 text-[13px] font-semibold uppercase tracking-wide text-faint">{itens.length} {itens.length === 1 ? 'compra' : 'compras'}</h2>
        {itens.length ? (
          <div className="folha divide-y divide-line overflow-hidden">
            {itens.map((p, i) => {
              const parcela = rotuloParcela(p.numero, p.total_parcelas)
              return (
                <m.div key={p.id} initial={{ opacity: 0, x: 16 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.15 + Math.min(i, 10) * 0.035 }}>
                  <Link href={`/contas/${p.compromisso_id}`} className="toque flex items-center gap-3 px-4 py-3">
                    <IconeCategoria icone={p.categoria_icone} cor={p.categoria_cor} tamanho={40} />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[16px] font-semibold">{p.descricao}</p>
                      <p className="truncate text-[13px] text-soft">{dataCurta(p.data_compra)}{parcela ? ` · parcela ${parcela}` : p.tipo === 'fixa' ? ' · todo mês' : ''}</p>
                    </div>
                    <Dinheiro valor={p.valor_efetivo} className={`text-[16px] font-semibold ${p.pago_em ? 'text-faint' : ''}`} />
                  </Link>
                </m.div>
              )
            })}
          </div>
        ) : (
          <p className="folha p-6 text-center text-[15px] text-soft">Nenhuma compra nesta fatura.</p>
        )}
      </Revelar>

      <Sheet aberto={pagando} aoFechar={() => setPagando(false)} titulo="Pagar fatura" rodape={
        <button disabled={enviando} onClick={pagar} className="toque h-[52px] w-full rounded-[16px] bg-primary text-[17px] font-semibold text-on-primary disabled:opacity-60">
          {enviando ? 'Pagando…' : `Pagar ${reais(emAberto)}`}
        </button>
      }>
        <p className="pb-4 pt-1 text-[16px] text-soft">
          As {itens.filter((p) => !p.pago_em).length} compras da fatura do <b className="text-fg">{cartao.nome}</b> de {dataCurta(vencimento)} ficam pagas hoje.
        </p>
      </Sheet>

      <Sheet aberto={lancandoValor} aoFechar={() => setLancandoValor(false)} titulo={`Fatura de ${nomeMes(vencimento).split(' de ')[0]}`} rodape={
        <button disabled={enviando} onClick={salvarValor} className="toque h-[52px] w-full rounded-[16px] bg-primary text-[17px] font-semibold text-on-primary disabled:opacity-60">
          {enviando ? 'Salvando…' : cent ? `Lançar ${reais(cent / 100)}` : 'Lançar'}
        </button>
      }>
        <p className="pt-1 text-[15px] leading-snug text-soft">
          O que já está nesta fatura do <b className="text-fg">{cartao.nome}</b> (vence {dataCurta(vencimento)}). Não precisa lançar compra por compra: digite o total que aparece no app do banco.
        </p>
        <CampoValor cent={cent} aoMudar={setCent} natureza="saida" />
        <input
          value={descricao}
          onChange={(e) => setDescricao(e.target.value)}
          placeholder="Valor da fatura"
          maxLength={120}
          className="h-12 w-full rounded-[14px] bg-surface px-4 text-center text-[17px] font-medium outline-none placeholder:text-faint"
        />
        <p className="mt-3 pb-2 text-center text-[13px] text-faint">Para outro mês, escolha o mês na faixa antes de lançar.</p>
      </Sheet>
    </main>
  )
}
