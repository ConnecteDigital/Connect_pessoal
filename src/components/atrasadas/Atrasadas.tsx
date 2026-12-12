'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { CalendarCheck, CircleCheck } from 'lucide-react'
import type { ParcelaView } from '@/lib/types'
import { dataCurta, nomeMes, type Iso } from '@/lib/domain/datas'
import { reais } from '@/lib/domain/dinheiro'
import { pagarParcelas } from '@/app/actions/parcelas'
import { Revelar } from '@/components/ui/Revelar'
import { Dinheiro } from '@/components/ui/Dinheiro'
import { Sheet } from '@/components/ui/Sheet'
import { useToast } from '@/components/ui/Toast'
import { LinhaParcela } from '@/components/parcela/LinhaParcela'

/**
 * Tudo o que venceu e não foi marcado como pago, de qualquer mês, num lugar
 * só. Paga uma a uma (bolinha) ou todas de uma vez.
 */
export function Atrasadas({ hoje, contas, entradas }: { hoje: Iso; contas: ParcelaView[]; entradas: ParcelaView[] }) {
  const router = useRouter()
  const toast = useToast()
  const [enviando, start] = useTransition()
  const [todas, setTodas] = useState(false)
  const total = contas.reduce((s, p) => s + Number(p.valor), 0)

  // por mês do vencimento (mais antigas primeiro)
  const meses = new Map<string, ParcelaView[]>()
  for (const p of contas) {
    const k = p.vencimento.slice(0, 7)
    meses.set(k, [...(meses.get(k) ?? []), p])
  }

  const pagarTodas = (noVencimento: boolean) => start(async () => {
    const r = await pagarParcelas(contas.map((p) => p.id), noVencimento)
    if (!r.ok) return toast(r.erro, 'erro')
    setTodas(false)
    toast(`${r.dados} ${r.dados === 1 ? 'conta marcada' : 'contas marcadas'} como paga${r.dados === 1 ? '' : 's'}`)
    router.refresh()
  })

  if (!contas.length && !entradas.length) {
    return (
      <Revelar ordem={1}>
        <div className="folha mt-4 flex flex-col items-center gap-2 px-6 py-12 text-center">
          <span className="grid size-14 place-items-center rounded-full bg-positive-soft text-positive"><CircleCheck size={28} /></span>
          <p className="text-[18px] font-semibold">Nada atrasado</p>
          <p className="text-[15px] text-soft">Tudo o que venceu está pago.</p>
        </div>
      </Revelar>
    )
  }

  return (
    <>
      {contas.length > 0 && (
        <Revelar ordem={1}>
          <div className="mt-2 px-1">
            <p className="text-[14px] font-medium text-soft">{contas.length} {contas.length === 1 ? 'conta venceu' : 'contas venceram'} sem pagar</p>
            <Dinheiro valor={total} className="block text-[34px] font-bold tracking-tight text-negative" />
            <p className="text-[14px] text-soft">Já pagou e só não marcou? Toque na bolinha, ou marque todas.</p>
          </div>
          <button onClick={() => setTodas(true)} className="toque mt-4 flex h-[52px] w-full items-center justify-center gap-2 rounded-[16px] bg-ink text-[17px] font-semibold text-on-ink">
            <CalendarCheck size={19} /> Já paguei todas
          </button>
        </Revelar>
      )}

      {[...meses.entries()].map(([k, lista], i) => (
        <Revelar key={k} ordem={2 + i}>
          <div className="mb-2 mt-7 flex items-end justify-between px-1">
            <h2 className="text-[13px] font-semibold uppercase tracking-wide text-faint">{nomeMes(`${k}-01`)}</h2>
            <span className="num text-[14px] font-semibold text-soft">{reais(lista.reduce((s, p) => s + Number(p.valor), 0))}</span>
          </div>
          <div className="folha divide-y divide-line overflow-hidden">
            {lista.map((p) => <LinhaParcela key={p.id} p={p} hoje={hoje} />)}
          </div>
        </Revelar>
      ))}

      {entradas.length > 0 && (
        <Revelar ordem={3 + meses.size}>
          <h2 className="mb-2 mt-7 px-1 text-[13px] font-semibold uppercase tracking-wide text-faint">Entradas que ainda não caíram</h2>
          <div className="folha divide-y divide-line overflow-hidden">
            {entradas.map((p) => <LinhaParcela key={p.id} p={p} hoje={hoje} subtitulo={`previsto ${dataCurta(p.vencimento)}${p.conta_recebimento ? ` · ${p.conta_recebimento}` : ''}`} />)}
          </div>
        </Revelar>
      )}

      <Sheet aberto={todas} aoFechar={() => setTodas(false)} titulo="Marcar todas como pagas">
        <p className="pb-4 pt-1 text-[16px] text-soft">
          {contas.length === 1 ? `A conta atrasada (${reais(total)}) fica paga.` : `As ${contas.length} contas atrasadas (${reais(total)}) ficam pagas.`} Quando você pagou?
        </p>
        <div className="flex flex-col gap-2 pb-2">
          <button disabled={enviando} onClick={() => pagarTodas(true)} className="toque folha flex flex-col items-start px-4 py-3 text-left disabled:opacity-60">
            <span className="text-[16px] font-semibold">Em dia</span>
            <span className="text-[14px] text-soft">cada uma no dia em que venceu (só não tinha marcado)</span>
          </button>
          <button disabled={enviando} onClick={() => pagarTodas(false)} className="toque folha flex flex-col items-start px-4 py-3 text-left disabled:opacity-60">
            <span className="text-[16px] font-semibold">Hoje</span>
            <span className="text-[14px] text-soft">paguei tudo agora, com atraso</span>
          </button>
        </div>
      </Sheet>
    </>
  )
}
