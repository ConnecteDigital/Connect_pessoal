'use client'

import { m } from 'motion/react'
import { Landmark } from 'lucide-react'
import { reais } from '@/lib/domain/dinheiro'
import { formatarDocumento, type UsoConta } from '@/lib/domain/recebimento'

const COR_SITUACAO = {
  sem_limite: 'var(--positive)',
  livre: 'var(--positive)',
  perto: 'var(--primary)',
  batido: 'var(--negative)',
} as const

/** Ícone da conta (banco), na cor escolhida. */
export function IconeConta({ cor, tamanho = 40 }: { cor: string; tamanho?: number }) {
  return (
    <span className="grid shrink-0 place-items-center rounded-[12px] text-white" style={{ width: tamanho, height: tamanho, background: cor }}>
      <Landmark size={tamanho * 0.48} strokeWidth={2.2} />
    </span>
  )
}

/** Valor compacto: 15000 → "15 mil", 9300 → "9,3 mil", 0 → "R$ 0". */
export function milhar(v: number): string {
  if (v >= 1000) return `${(Math.round(v / 100) / 10).toLocaleString('pt-BR')} mil`
  return `R$ ${Math.round(v)}`
}

/** Barra de quanto do limite do mês já foi usado. */
export function BarraLimite({ u, altura = 6, atraso = 0 }: { u: UsoConta; altura?: number; atraso?: number }) {
  if (!u.limite_mensal) return null
  const recebido = Math.min(1, u.recebido / u.limite_mensal)
  const previsto = Math.min(1, u.previsto / u.limite_mensal)
  const cor = COR_SITUACAO[u.situacao]
  return (
    <div className="relative w-full overflow-hidden rounded-full bg-chip" style={{ height: altura }}>
      {/* o que ainda vai cair: mais clarinho */}
      <m.span className="absolute inset-y-0 left-0 rounded-full opacity-35" style={{ background: cor }}
        initial={{ width: 0 }} animate={{ width: `${previsto * 100}%` }} transition={{ type: 'spring', damping: 30, stiffness: 120, delay: atraso }} />
      <m.span className="absolute inset-y-0 left-0 rounded-full" style={{ background: cor }}
        initial={{ width: 0 }} animate={{ width: `${recebido * 100}%` }} transition={{ type: 'spring', damping: 30, stiffness: 120, delay: atraso + 0.08 }} />
    </div>
  )
}

/** Texto da situação: "faltam R$ 5.700" / "limite batido". */
export function textoSituacao(u: UsoConta): string {
  if (!u.limite_mensal) return u.previsto ? `entrou ${reais(u.previsto)} no mês` : 'sem limite definido'
  if (u.situacao === 'batido') {
    const passou = u.previsto - u.limite_mensal
    return passou > 0 ? `passou ${reais(passou)} do limite` : 'limite do mês batido'
  }
  return `cabem mais ${reais(u.folga ?? 0)} este mês`
}

/** Linha de uma conta: nome, CNPJ, quanto entrou e a barra do limite. */
export function LinhaUsoConta({ u, sugerida = false, atraso = 0 }: { u: UsoConta; sugerida?: boolean; atraso?: number }) {
  const doc = formatarDocumento(u.documento)
  return (
    <div className={`flex items-center gap-3 ${u.arquivada ? 'opacity-50' : ''}`}>
      <IconeConta cor={u.cor} />
      <div className="min-w-0 flex-1">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="truncate text-[16px] font-semibold">{u.nome}</p>
            {(sugerida || u.situacao === 'batido') && (
              <span className={`mt-0.5 inline-block rounded-full px-1.5 py-px text-[10.5px] font-bold uppercase tracking-wide ${u.situacao === 'batido' ? 'bg-negative-soft text-negative' : 'bg-positive-soft text-positive'}`}>
                {u.situacao === 'batido' ? 'limite batido' : 'usar agora'}
              </span>
            )}
          </div>
          <p className="num shrink-0 text-right text-[15px] font-semibold leading-tight">
            {reais(u.previsto)}
            {u.limite_mensal ? <span className="block text-[12px] font-normal text-faint">de {milhar(u.limite_mensal)}</span> : null}
          </p>
        </div>
        <p className="truncate text-[13px] text-soft">{[u.banco, doc].filter(Boolean).join(' · ') || textoSituacao(u)}</p>
        {u.limite_mensal ? (
          <>
            <div className="mt-2"><BarraLimite u={u} atraso={atraso} /></div>
            <p className={`mt-1 text-[12px] font-medium ${u.situacao === 'batido' ? 'text-negative' : u.situacao === 'perto' ? 'text-primary-ink' : 'text-soft'}`}>
              {textoSituacao(u)}{u.recebido < u.previsto ? ` · ${reais(u.previsto - u.recebido)} ainda vai cair` : ''}
            </p>
          </>
        ) : null}
      </div>
    </div>
  )
}
