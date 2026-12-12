'use client'

import { useState, useTransition } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { AnimatePresence, m } from 'motion/react'
import { Check, ChevronRight, CreditCard, RotateCcw } from 'lucide-react'
import type { ParcelaView } from '@/lib/types'
import { dataBr, dataCurta, hojeBrasil, quando } from '@/lib/domain/datas'
import { lerValor, reais } from '@/lib/domain/dinheiro'
import { rotuloParcela } from '@/lib/domain/parcelas'
import { ROTULO_FORMA, type FormaPagamento } from '@/lib/domain/lancamento'
import { desfazerPagamento, excluirParcela, pagarParcela } from '@/app/actions/parcelas'
import { IconeCategoria } from '@/components/ui/IconeCategoria'
import { Dinheiro } from '@/components/ui/Dinheiro'
import { Sheet } from '@/components/ui/Sheet'
import { useToast } from '@/components/ui/Toast'

/**
 * Uma conta/parcela na lista. O círculo à direita paga na hora (com
 * "Desfazer"); tocar na linha abre os detalhes (pagar outro valor, outra
 * data, tirar este mês, ver a conta toda).
 * Parcela de cartão não se paga sozinha: vai com a fatura.
 */
export function LinhaParcela({ p, mostrarData = true, hoje = hojeBrasil(), titulo, subtitulo }: { p: ParcelaView; mostrarData?: boolean; hoje?: string; titulo?: string; subtitulo?: string }) {
  const router = useRouter()
  const toast = useToast()
  const [paga, setPaga] = useState(!!p.pago_em)
  const [detalhe, setDetalhe] = useState(false)
  const [, start] = useTransition()
  const entrada = p.natureza === 'entrada'
  const noCartao = !!p.cartao_id

  const alternar = () => {
    const pagar = !paga
    setPaga(pagar)
    if (pagar && navigator.vibrate) navigator.vibrate(12)
    start(async () => {
      const r = pagar ? await pagarParcela(p.id) : await desfazerPagamento(p.id)
      if (!r.ok) {
        setPaga(!pagar)
        toast(r.erro, 'erro')
        return
      }
      if (pagar) {
        toast(entrada ? 'Recebido' : 'Pago', 'ok', {
          rotulo: 'Desfazer',
          fazer: () => {
            setPaga(false)
            start(async () => { await desfazerPagamento(p.id); router.refresh() })
          },
        })
      }
      router.refresh()
    })
  }

  const parcela = rotuloParcela(p.numero, p.total_parcelas)
  const atrasada = !paga && p.vencimento < hoje
  const sub = [
    mostrarData ? (atrasada ? `venceu ${dataCurta(p.vencimento)}` : quando(p.vencimento, hoje)) : null,
    parcela ? `parcela ${parcela}` : p.tipo === 'fixa' ? 'todo mês' : null,
    noCartao ? p.cartao : null,
  ].filter(Boolean).join(' · ')

  return (
    <>
      <m.div layout className="flex items-center gap-3 px-4 py-3">
        <button onClick={() => setDetalhe(true)} className="toque flex min-w-0 flex-1 items-center gap-3 text-left">
          <IconeCategoria icone={p.categoria_icone} cor={p.categoria_cor} tamanho={40} />
          <span className="min-w-0 flex-1">
            <span className={`block truncate text-[16px] font-semibold transition-colors ${paga && !entrada ? 'text-faint line-through decoration-faint/60' : ''}`}>{titulo ?? p.descricao}</span>
            <span className={`block truncate text-[13px] ${atrasada ? 'font-medium text-negative' : 'text-soft'}`}>{subtitulo ?? (sub || p.categoria || ' ')}</span>
          </span>
          <Dinheiro valor={p.valor_efetivo} sinal={entrada ? '+' : undefined} className={`text-[16px] font-semibold ${entrada ? (paga ? 'text-positive' : 'text-soft') : paga ? 'text-faint' : ''}`} />
        </button>
        {noCartao ? (
          <span className="grid size-[30px] shrink-0 place-items-center rounded-full bg-chip text-faint" title="Vai na fatura do cartão">
            <CreditCard size={15} />
          </span>
        ) : (
          <button
            onClick={alternar}
            aria-label={paga ? 'Desfazer pagamento' : entrada ? 'Marcar como recebido' : 'Marcar como pago'}
            className="relative grid size-[30px] shrink-0 place-items-center"
          >
            <m.span
              className="absolute inset-0 rounded-full border-2"
              animate={{
                borderColor: paga ? 'var(--positive)' : atrasada ? 'var(--negative)' : 'var(--border-strong)',
                backgroundColor: paga ? 'var(--positive)' : 'rgba(0,0,0,0)',
                scale: paga ? [1, 1.18, 1] : 1,
              }}
              transition={{ duration: 0.32 }}
            />
            <AnimatePresence>
              {paga && (
                <m.span initial={{ scale: 0, rotate: -30 }} animate={{ scale: 1, rotate: 0 }} exit={{ scale: 0 }} className="relative text-white">
                  <Check size={17} strokeWidth={3.2} />
                </m.span>
              )}
            </AnimatePresence>
          </button>
        )}
      </m.div>
      <DetalheParcela p={p} paga={paga} aberto={detalhe} aoFechar={() => setDetalhe(false)} aoMudarPaga={setPaga} />
    </>
  )
}

function DetalheParcela({ p, paga, aberto, aoFechar, aoMudarPaga }: {
  p: ParcelaView
  paga: boolean
  aberto: boolean
  aoFechar: () => void
  aoMudarPaga: (v: boolean) => void
}) {
  const router = useRouter()
  const toast = useToast()
  const [enviando, start] = useTransition()
  const hoje = hojeBrasil()
  const [valor, setValor] = useState(String(p.valor_efetivo).replace('.', ','))
  const [data, setData] = useState(hoje)
  const entrada = p.natureza === 'entrada'
  const parcela = rotuloParcela(p.numero, p.total_parcelas)

  const executar = (f: () => Promise<{ ok: boolean; erro?: string }>, msg: string, depois?: () => void) => {
    start(async () => {
      const r = await f()
      if (!r.ok) return toast(r.erro ?? 'Não deu certo.', 'erro')
      depois?.()
      toast(msg)
      aoFechar()
      router.refresh()
    })
  }

  const pagar = () => {
    const v = lerValor(valor)
    if (v == null || v < 0) return toast('Valor inválido', 'erro')
    executar(() => pagarParcela(p.id, { data, valor: v }), entrada ? 'Recebido' : 'Pago', () => aoMudarPaga(true))
  }

  return (
    <Sheet
      aberto={aberto}
      aoFechar={aoFechar}
      titulo={p.descricao}
      rodape={p.cartao_id ? undefined : paga ? (
        <button disabled={enviando} onClick={() => executar(() => desfazerPagamento(p.id), 'Pagamento desfeito', () => aoMudarPaga(false))} className="toque flex h-[52px] w-full items-center justify-center gap-2 rounded-[16px] bg-chip text-[17px] font-semibold disabled:opacity-60">
          <RotateCcw size={18} /> Desfazer pagamento
        </button>
      ) : (
        <button disabled={enviando} onClick={pagar} className="toque h-[52px] w-full rounded-[16px] bg-primary text-[17px] font-semibold text-on-primary disabled:opacity-60">
          {enviando ? 'Salvando…' : entrada ? 'Marcar como recebido' : 'Marcar como pago'}
        </button>
      )}
    >
      <div className="flex flex-col items-center pb-4 pt-2 text-center">
        <IconeCategoria icone={p.categoria_icone} cor={p.categoria_cor} tamanho={56} />
        <Dinheiro valor={p.valor_efetivo} sinal={entrada ? '+' : undefined} className={`mt-3 text-[40px] font-semibold tracking-tight ${entrada ? 'text-positive' : ''}`} />
        <p className="mt-1 text-[15px] text-soft">
          {p.pago_em ? `${entrada ? 'recebido' : 'pago'} em ${dataBr(p.pago_em)}` : `${entrada ? 'entra' : 'vence'} ${dataBr(p.vencimento)}`}
        </p>
      </div>

      <div className="folha divide-y divide-line">
        <Linha rotulo="Categoria" valor={p.categoria ?? 'Sem categoria'} />
        {parcela && <Linha rotulo="Parcela" valor={parcela} />}
        {p.tipo === 'fixa' && <Linha rotulo="Repete" valor="todo mês" />}
        <Linha rotulo="Pagamento" valor={p.cartao ? `Cartão ${p.cartao}` : p.forma_pagamento ? ROTULO_FORMA[p.forma_pagamento as FormaPagamento] ?? p.forma_pagamento : '—'} />
        {p.observacao && <Linha rotulo="Obs." valor={p.observacao} />}
      </div>

      {p.cartao_id && !paga && (
        <p className="mt-4 rounded-[16px] bg-primary-soft p-3.5 text-[14px] text-soft">
          Esta parcela está no cartão <b className="text-fg">{p.cartao}</b>: ela é paga junto com a fatura de {dataCurta(p.vencimento)}.
        </p>
      )}

      {!p.cartao_id && !paga && (
        <div className="folha mt-4 divide-y divide-line">
          <label className="flex h-[52px] items-center justify-between gap-3 px-4">
            <span className="text-[16px]">Valor {entrada ? 'recebido' : 'pago'}</span>
            <input inputMode="decimal" value={valor} onChange={(e) => setValor(e.target.value)} className="num w-32 rounded-[9px] bg-chip px-2.5 py-1 text-right text-[16px] font-semibold outline-none" />
          </label>
          <label className="flex h-[52px] items-center justify-between px-4">
            <span className="text-[16px]">Data</span>
            <input type="date" value={data} onChange={(e) => e.target.value && setData(e.target.value)} className="rounded-[9px] bg-chip px-2.5 py-1 text-[16px] font-medium outline-none" />
          </label>
        </div>
      )}

      <div className="mt-4 flex flex-col gap-2">
        <Link href={`/contas/${p.compromisso_id}`} onClick={aoFechar} className="toque folha flex h-[52px] items-center justify-between px-4 text-[16px] font-medium">
          Ver a conta inteira <ChevronRight size={18} className="text-faint" />
        </Link>
        {!paga && p.tipo === 'fixa' && (
          <button
            disabled={enviando}
            onClick={() => executar(() => excluirParcela(p.id), 'Tirado deste mês')}
            className="toque h-[48px] text-[15px] font-medium text-negative"
          >
            Este mês não tem
          </button>
        )}
      </div>
      <p className="mt-2 text-center text-[12px] text-faint">{reais(p.valor)} previsto</p>
    </Sheet>
  )
}

function Linha({ rotulo, valor }: { rotulo: string; valor: React.ReactNode }) {
  return (
    <div className="flex min-h-[48px] items-center justify-between gap-4 px-4 py-2.5">
      <span className="text-[15px] text-soft">{rotulo}</span>
      <span className="text-right text-[15px] font-medium">{valor}</span>
    </div>
  )
}
