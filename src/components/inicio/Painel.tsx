'use client'

import Link from 'next/link'
import { m } from 'motion/react'
import { TriangleAlert, ChevronRight } from 'lucide-react'
import type { ResumoMes } from '@/lib/types'
import { Dinheiro } from '@/components/ui/Dinheiro'
import { useApp } from '@/components/shell/AppShell'
import { reais } from '@/lib/domain/dinheiro'

/**
 * O número do mês: quanto sobra no fim do mês (o que entra − o que sai).
 * A cápsula mostra o mês inteiro: pago · falta pagar · sobra.
 */
export function Painel({ r, mesNome }: { r: ResumoMes | null; mesNome: string }) {
  const { pronto } = useApp()
  const entradas = Number(r?.entradas_previstas ?? 0)
  const pagas = Number(r?.saidas_pagas ?? 0)
  const aPagar = Number(r?.saidas_a_pagar ?? 0)
  const sobra = Number(r?.saldo_previsto ?? 0)
  const base = Math.max(entradas, pagas + aPagar, 1)
  const partes = [
    { chave: 'pago', valor: pagas, cor: 'var(--ink)', rotulo: 'Pago' },
    { chave: 'falta', valor: aPagar, cor: 'var(--primary)', rotulo: 'Falta pagar' },
    { chave: 'sobra', valor: Math.max(0, sobra), cor: 'var(--positive)', rotulo: 'Sobra' },
  ]

  return (
    <div>
      <p className="text-[15px] font-medium text-soft">{sobra >= 0 ? `Sobra em ${mesNome}` : `Falta em ${mesNome}`}</p>
      <Dinheiro
        valor={Math.abs(sobra)}
        contar pausado={!pronto}
        atraso={0.25}
        className={`mt-0.5 block text-[46px] font-bold leading-[1.05] tracking-[-0.035em] ${sobra < 0 ? 'text-negative' : ''}`}
      />
      <p className="mt-1 text-[14px] text-soft">
        <Link href="/contas?ver=entradas" className="underline decoration-line-strong underline-offset-4">entra <span className="num font-semibold text-fg">{reais(entradas)}</span></Link> · sai <span className="num font-semibold text-fg">{reais(pagas + aPagar)}</span>
      </p>

      <div className="mt-4 flex h-[10px] w-full gap-[3px]">
        {partes.map((p, i) => (
          <m.span
            key={p.chave}
            className="h-full rounded-full"
            style={{ background: p.cor, opacity: p.chave === 'sobra' ? 0.85 : 1 }}
            initial={{ flexGrow: 0.0001 }}
            animate={pronto ? { flexGrow: Math.max(0.0001, p.valor / base) } : undefined}
            transition={{ type: 'spring', damping: 24, stiffness: 110, delay: 0.35 + i * 0.12 }}
          />
        ))}
      </div>
      <div className="mt-2.5 flex flex-wrap gap-x-4 gap-y-1">
        {partes.map((p) => (
          <span key={p.chave} className="flex items-center gap-1.5 text-[13px] text-soft">
            <span className="size-2 rounded-full" style={{ background: p.cor }} />
            {p.rotulo} <span className="num font-semibold text-fg">{reais(p.valor)}</span>
          </span>
        ))}
      </div>

      {r && r.atrasadas_qtd > 0 && (
        <m.div initial={{ opacity: 0, scale: 0.96 }} animate={pronto ? { opacity: 1, scale: 1 } : undefined} transition={{ delay: 0.8, type: 'spring' }}>
          <Link href="/atrasadas" className="toque mt-4 flex items-center gap-3 rounded-[18px] bg-negative-soft px-4 py-3 text-negative">
            <TriangleAlert size={20} className="shrink-0" />
            <span className="flex-1 text-[15px] font-semibold">
              {r.atrasadas_qtd} {r.atrasadas_qtd === 1 ? 'conta atrasada' : 'contas atrasadas'} · {reais(r.atrasadas_valor)}
            </span>
            <ChevronRight size={18} />
          </Link>
        </m.div>
      )}
    </div>
  )
}
