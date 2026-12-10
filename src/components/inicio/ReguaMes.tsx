'use client'

import { useMemo } from 'react'
import { useRouter } from 'next/navigation'
import { m } from 'motion/react'
import { partes, ultimoDia, type Iso } from '@/lib/domain/datas'
import type { ParcelaView } from '@/lib/types'

/**
 * Régua do mês: um traço por dia; em cima, as contas do dia (bolinha do
 * tamanho do valor: laranja = a pagar, cinza = pago); embaixo, o que entra
 * (verde). A linha laranja é hoje. Tocar num dia abre a agenda dele.
 */
export function ReguaMes({ hoje, parcelas, pronto }: { hoje: Iso; parcelas: ParcelaView[]; pronto: boolean }) {
  const router = useRouter()
  const { ano, mes, dia: diaHoje } = partes(hoje)
  const n = ultimoDia(ano, mes)
  const L = 340
  const X0 = 6
  const passo = (L - X0 * 2) / (n - 1)
  const x = (d: number) => X0 + (d - 1) * passo
  const BASE = 46

  const dias = useMemo(() => {
    const porDia = new Map<number, { aPagar: number; pago: number; entra: number }>()
    for (const p of parcelas) {
      const d = partes(p.vencimento).dia
      const v = porDia.get(d) ?? { aPagar: 0, pago: 0, entra: 0 }
      const valor = Number(p.valor_efetivo)
      if (p.natureza === 'entrada') v.entra += valor
      else if (p.pago_em) v.pago += valor
      else v.aPagar += valor
      porDia.set(d, v)
    }
    return porDia
  }, [parcelas])

  const maior = Math.max(1, ...[...dias.values()].flatMap((v) => [v.aPagar + v.pago, v.entra]))
  const raio = (v: number) => (v > 0 ? 2.6 + Math.sqrt(v / maior) * 7.5 : 0)

  return (
    <div className="relative">
      <svg viewBox={`0 0 ${L} 72`} className="w-full overflow-visible" role="img" aria-label="Contas do mês, dia a dia">
        {Array.from({ length: n }, (_, i) => {
          const d = i + 1
          const v = dias.get(d)
          const semana = new Date(Date.UTC(ano, mes - 1, d)).getUTCDay()
          const fimDeSemana = semana === 0 || semana === 6
          const passado = d < diaHoje
          const altura = d === 1 || d === n || d % 5 === 0 ? 10 : 6
          const saida = v ? v.aPagar + v.pago : 0
          return (
            <g key={d}>
              <m.line
                x1={x(d)} x2={x(d)} y1={BASE} y2={BASE - altura}
                stroke="currentColor"
                className={passado ? 'text-faint' : 'text-soft'}
                strokeOpacity={fimDeSemana ? 0.35 : 0.7}
                strokeWidth={1.4} strokeLinecap="round"
                initial={{ pathLength: 0, opacity: 0 }}
                animate={pronto ? { pathLength: 1, opacity: 1 } : undefined}
                transition={{ delay: 0.15 + i * 0.018, duration: 0.3 }}
              />
              {saida > 0 && (
                <m.circle
                  cx={x(d)} cy={BASE - 22} r={raio(saida)}
                  fill={v!.aPagar > 0 ? 'var(--primary)' : 'var(--foreground-faint)'}
                  fillOpacity={v!.aPagar > 0 ? 1 : 0.55}
                  initial={{ scale: 0 }}
                  animate={pronto ? { scale: 1 } : undefined}
                  style={{ transformOrigin: `${x(d)}px ${BASE - 22}px` }}
                  transition={{ delay: 0.45 + i * 0.018, type: 'spring', damping: 12, stiffness: 300 }}
                />
              )}
              {v && v.entra > 0 && (
                <m.circle
                  cx={x(d)} cy={BASE + 12} r={Math.max(3, raio(v.entra) * 0.8)}
                  fill="var(--positive)"
                  initial={{ scale: 0 }}
                  animate={pronto ? { scale: 1 } : undefined}
                  style={{ transformOrigin: `${x(d)}px ${BASE + 12}px` }}
                  transition={{ delay: 0.5 + i * 0.018, type: 'spring', damping: 12, stiffness: 300 }}
                />
              )}
              <rect
                x={x(d) - passo / 2} y={0} width={passo} height={72} fill="transparent"
                onClick={() => router.push(`/agenda?dia=${ano}-${String(mes).padStart(2, '0')}-${String(d).padStart(2, '0')}`)}
              />
            </g>
          )
        })}
        {/* hoje */}
        <m.g initial={{ opacity: 0 }} animate={pronto ? { opacity: 1 } : undefined} transition={{ delay: 0.15 + diaHoje * 0.018 }}>
          <line x1={x(diaHoje)} x2={x(diaHoje)} y1={8} y2={BASE + 3} stroke="var(--primary)" strokeWidth={2} strokeLinecap="round" />
          <circle cx={x(diaHoje)} cy={BASE + 3} r={3} fill="var(--primary)" />
        </m.g>
      </svg>
      <div className="mt-0.5 flex justify-between text-[11px] font-medium text-faint">
        <span>1</span>
        <span className="text-primary-ink" style={{ position: 'absolute', left: `calc(${(x(diaHoje) / L) * 100}% - 14px)` }}>hoje</span>
        <span>{n}</span>
      </div>
    </div>
  )
}
