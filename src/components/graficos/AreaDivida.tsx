'use client'

import { useId } from 'react'
import { m } from 'motion/react'
import { nomeMes, type Iso } from '@/lib/domain/datas'

/**
 * Curva da dívida mês a mês (desce conforme as parcelas acabam). Área com
 * degradê laranja; o primeiro ponto (agora) destacado; o último mostra
 * quanto sobra no fim do período.
 */
export function AreaDivida({ pontos, pronto = true, altura = 92 }: { pontos: { mes: Iso; divida: number }[]; pronto?: boolean; altura?: number }) {
  const id = useId().replace(/:/g, '')
  if (pontos.length < 2) return null
  const L = 320
  const H = altura
  const topo = 10
  const base = H - 18
  const max = Math.max(1, ...pontos.map((p) => p.divida))
  const x = (i: number) => (i / (pontos.length - 1)) * (L - 8) + 4
  const y = (v: number) => base - (v / max) * (base - topo)

  // curva suave (Catmull-Rom → Bézier)
  const P = pontos.map((p, i) => [x(i), y(p.divida)] as const)
  let d = `M${P[0][0]},${P[0][1]}`
  for (let i = 0; i < P.length - 1; i++) {
    const p0 = P[i - 1] ?? P[i]
    const p1 = P[i]
    const p2 = P[i + 1]
    const p3 = P[i + 2] ?? p2
    const c1 = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6]
    const c2 = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6]
    d += ` C${c1[0]},${Math.min(base, c1[1])} ${c2[0]},${Math.min(base, c2[1])} ${p2[0]},${p2[1]}`
  }
  const area = `${d} L${P[P.length - 1][0]},${base} L${P[0][0]},${base} Z`
  const meio = Math.floor((pontos.length - 1) / 2)

  return (
    <svg viewBox={`0 0 ${L} ${H}`} className="w-full overflow-visible" role="img" aria-label="Como a dívida diminui nos próximos meses">
      <defs>
        <linearGradient id={`a${id}`} x1="0" x2="0" y1="0" y2="1">
          <stop offset="0%" stopColor="var(--primary)" stopOpacity="0.32" />
          <stop offset="100%" stopColor="var(--primary)" stopOpacity="0" />
        </linearGradient>
      </defs>
      <m.path d={area} fill={`url(#a${id})`} initial={{ opacity: 0 }} animate={pronto ? { opacity: 1 } : undefined} transition={{ delay: 0.6, duration: 0.8 }} />
      <m.path
        d={d} fill="none" stroke="var(--primary)" strokeWidth={2.6} strokeLinecap="round"
        initial={{ pathLength: 0 }} animate={pronto ? { pathLength: 1 } : undefined}
        transition={{ duration: 1.3, ease: [0.16, 1, 0.3, 1], delay: 0.2 }}
      />
      <m.circle cx={P[0][0]} cy={P[0][1]} r={4.5} fill="var(--primary)" stroke="var(--surface)" strokeWidth={2.5}
        initial={{ scale: 0 }} animate={pronto ? { scale: 1 } : undefined} transition={{ delay: 0.2, type: 'spring' }} style={{ transformOrigin: `${P[0][0]}px ${P[0][1]}px` }} />
      <m.circle cx={P[P.length - 1][0]} cy={P[P.length - 1][1]} r={3.5} fill="var(--surface)" stroke="var(--primary)" strokeWidth={2}
        initial={{ scale: 0 }} animate={pronto ? { scale: 1 } : undefined} transition={{ delay: 1.4, type: 'spring' }} style={{ transformOrigin: `${P[P.length - 1][0]}px ${P[P.length - 1][1]}px` }} />
      {[0, meio, pontos.length - 1].map((i) => (
        <text key={i} x={x(i)} y={H - 2} textAnchor={i === 0 ? 'start' : i === pontos.length - 1 ? 'end' : 'middle'} className="fill-[var(--foreground-faint)] text-[10.5px] font-medium">
          {nomeMes(pontos[i].mes, true)}
        </text>
      ))}
    </svg>
  )
}
