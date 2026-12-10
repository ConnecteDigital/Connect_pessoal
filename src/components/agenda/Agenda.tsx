'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import { m } from 'motion/react'
import type { ParcelaView } from '@/lib/types'
import { diaDaSemana, iso, partes, quando, ultimoDia, type Iso } from '@/lib/domain/datas'
import { reais } from '@/lib/domain/dinheiro'
import { Dinheiro } from '@/components/ui/Dinheiro'
import { LinhaParcela } from '@/components/parcela/LinhaParcela'
import { Revelar } from '@/components/ui/Revelar'
import { useApp } from '@/components/shell/AppShell'

const SEMANA = ['D', 'S', 'T', 'Q', 'Q', 'S', 'S']

/**
 * Agenda do mês: calendário com pontinhos (laranja = a pagar, verde = entra,
 * cinza = pago) e, embaixo, as contas dia a dia. Tocar num dia rola até ele.
 */
export function Agenda({ mes, hoje, parcelas, atrasadas, diaInicial, focarAtrasadas }: {
  mes: Iso
  hoje: Iso
  parcelas: ParcelaView[]
  atrasadas: ParcelaView[]
  diaInicial: Iso | null
  focarAtrasadas: boolean
}) {
  const { pronto } = useApp()
  const { ano, mes: m0 } = partes(mes)
  const n = ultimoDia(ano, m0)
  const inicioSemana = new Date(Date.UTC(ano, m0 - 1, 1)).getUTCDay()
  const [selecionado, setSelecionado] = useState<Iso | null>(diaInicial)
  const grupos = useRef(new Map<Iso, HTMLElement>())

  const porDia = useMemo(() => {
    const mapa = new Map<Iso, ParcelaView[]>()
    for (const p of parcelas) mapa.set(p.vencimento, [...(mapa.get(p.vencimento) ?? []), p])
    return mapa
  }, [parcelas])

  const totais = useMemo(() => {
    let aPagar = 0, pago = 0, entra = 0
    for (const p of parcelas) {
      const v = Number(p.valor_efetivo)
      if (p.natureza === 'entrada') entra += v
      else if (p.pago_em) pago += v
      else aPagar += v
    }
    return { aPagar, pago, entra }
  }, [parcelas])

  const irPara = (d: Iso) => {
    setSelecionado(d)
    const alvo = grupos.current.get(d) ?? [...grupos.current.entries()].find(([k]) => k >= d)?.[1]
    alvo?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

  // chegou com ?dia= (vindo da régua do Início): rola até ele
  useEffect(() => {
    if (!diaInicial) return
    const t = setTimeout(() => {
      const alvo = grupos.current.get(diaInicial) ?? [...grupos.current.entries()].find(([k]) => k >= diaInicial)?.[1]
      alvo?.scrollIntoView({ behavior: 'smooth', block: 'start' })
    }, 450)
    return () => clearTimeout(t)
  }, [diaInicial])

  const dias = [...porDia.keys()].sort()

  return (
    <div>
      <Revelar ordem={1}>
        <div className="folha p-3">
          <div className="grid grid-cols-7 pb-1 text-center text-[11px] font-semibold text-faint">
            {SEMANA.map((s, i) => <span key={i}>{s}</span>)}
          </div>
          <div className="grid grid-cols-7 gap-y-0.5">
            {Array.from({ length: inicioSemana }, (_, i) => <span key={`v${i}`} />)}
            {Array.from({ length: n }, (_, i) => {
              const d = iso(ano, m0, i + 1)
              const itens = porDia.get(d) ?? []
              const aPagar = itens.some((p) => !p.pago_em && p.natureza === 'saida')
              const entra = itens.some((p) => p.natureza === 'entrada')
              const tudoPago = itens.length > 0 && itens.every((p) => p.pago_em)
              const ehHoje = d === hoje
              const sel = d === selecionado
              return (
                <m.button
                  key={d}
                  onClick={() => irPara(d)}
                  className="relative flex h-[46px] flex-col items-center justify-center"
                  initial={{ opacity: 0, scale: 0.6 }}
                  animate={pronto ? { opacity: 1, scale: 1 } : undefined}
                  transition={{ delay: 0.12 + i * 0.012, type: 'spring', damping: 18, stiffness: 300 }}
                >
                  {sel && <m.span layoutId="dia-sel" className="absolute inset-x-1 inset-y-0.5 rounded-[14px] bg-chip" transition={{ type: 'spring', damping: 30, stiffness: 400 }} />}
                  <span className={`num relative grid size-[30px] place-items-center rounded-full text-[16px] ${ehHoje ? 'bg-primary font-bold text-on-primary' : d < hoje ? 'text-faint' : 'font-medium'}`}>{i + 1}</span>
                  <span className="relative mt-0.5 flex h-[5px] gap-[3px]">
                    {aPagar && <span className={`size-[5px] rounded-full ${d < hoje ? 'bg-negative' : 'bg-primary'}`} />}
                    {entra && <span className="size-[5px] rounded-full bg-positive" />}
                    {tudoPago && !entra && <span className="size-[5px] rounded-full bg-faint/60" />}
                  </span>
                </m.button>
              )
            })}
          </div>
        </div>
      </Revelar>

      <Revelar ordem={2}>
        <div className="mt-3 grid grid-cols-3 gap-2">
          <Total rotulo="A pagar" valor={totais.aPagar} cor="text-primary-ink" />
          <Total rotulo="Pago" valor={totais.pago} />
          <Total rotulo="Entra" valor={totais.entra} cor="text-positive" />
        </div>
      </Revelar>

      {atrasadas.length > 0 && (
        <Revelar ordem={3}>
          <section className={`mt-7 ${focarAtrasadas ? 'scroll-mt-4' : ''}`}>
            <h2 className="mb-2 px-1 text-[13px] font-semibold uppercase tracking-wide text-negative">Atrasadas de outros meses</h2>
            <div className="folha divide-y divide-line overflow-hidden ring-1 ring-negative/25">
              {atrasadas.map((p) => <LinhaParcela key={p.id} p={p} hoje={hoje} />)}
            </div>
          </section>
        </Revelar>
      )}

      {dias.length === 0 && (
        <p className="mt-10 text-center text-[15px] text-soft">Nenhuma conta neste mês.</p>
      )}

      {dias.map((d, i) => {
        const itens = porDia.get(d)!
        const totalDia = itens.filter((p) => p.natureza === 'saida').reduce((s, p) => s + Number(p.valor_efetivo), 0)
        const rel = quando(d, hoje)
        const titulo = ['Hoje', 'Amanhã', 'Ontem'].includes(rel) ? `${rel} · ${diaDaSemana(d)}` : `${diaDaSemana(d)}, ${partes(d).dia}`
        return (
          <Revelar key={d} ordem={Math.min(i, 6) + 3}>
            <section ref={(el) => { if (el) grupos.current.set(d, el) }} className="mt-7 scroll-mt-4">
              <div className="mb-2 flex items-baseline justify-between px-1">
                <h2 className={`text-[13px] font-semibold uppercase tracking-wide ${d === hoje ? 'text-primary-ink' : 'text-faint'}`}>{titulo}</h2>
                {totalDia > 0 && <span className="num text-[13px] font-semibold text-faint">{reais(totalDia)}</span>}
              </div>
              <div className={`folha divide-y divide-line overflow-hidden transition-shadow ${d === selecionado ? 'ring-2 ring-primary/40' : ''}`}>
                {itens.map((p) => <LinhaParcela key={p.id} p={p} hoje={hoje} mostrarData={false} />)}
              </div>
            </section>
          </Revelar>
        )
      })}
    </div>
  )
}

function Total({ rotulo, valor, cor = '' }: { rotulo: string; valor: number; cor?: string }) {
  return (
    <div className="folha px-3 py-2.5">
      <p className="text-[12px] font-medium text-soft">{rotulo}</p>
      <Dinheiro valor={valor} className={`block text-[16px] font-semibold ${cor}`} />
    </div>
  )
}
