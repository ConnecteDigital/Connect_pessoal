'use client'

import Link from 'next/link'
import { m } from 'motion/react'
import { TrendingDown, TrendingUp } from 'lucide-react'
import type { DadosBalanco } from '@/lib/db/leituras'
import { dataCurta, nomeMes, type Iso } from '@/lib/domain/datas'
import { reais } from '@/lib/domain/dinheiro'
import { Revelar } from '@/components/ui/Revelar'
import { Dinheiro } from '@/components/ui/Dinheiro'
import { IconeCategoria } from '@/components/ui/IconeCategoria'
import { BarrasMeses } from '@/components/graficos/BarrasMeses'
import { BarraCategorias } from '@/components/graficos/BarraCategorias'
import { AreaDivida } from '@/components/graficos/AreaDivida'
import { useApp } from '@/components/shell/AppShell'

/**
 * Balanço do mês: quanto entrou e saiu, quanto a dívida caiu, comparação com
 * o mês anterior, para onde foi o dinheiro e a previsão dos próximos meses.
 */
export function Balanco({ mes, dados }: { mes: Iso; dados: DadosBalanco }) {
  const { pronto } = useApp()
  const atual = dados.meses[dados.meses.length - 1]
  const anterior = dados.meses[dados.meses.length - 2]
  const nome = nomeMes(mes).split(' de ')[0]
  const nomeAnt = anterior ? nomeMes(anterior.mes).split(' de ')[0] : ''
  if (!atual) return <p className="mt-10 text-center text-soft">Sem dados ainda.</p>

  const saldo = Number(atual.saldo)
  const saidas = Number(atual.saidas)
  const variacao = anterior && Number(anterior.saidas) > 0 ? (saidas - Number(anterior.saidas)) / Number(anterior.saidas) : null
  const comp = [
    { rotulo: 'Contas fixas', valor: Number(atual.fixas), cor: 'var(--ink)' },
    { rotulo: 'Parcelas', valor: Number(atual.parcelas), cor: 'var(--primary)' },
    { rotulo: 'Gastos do dia a dia', valor: Number(atual.avulsos), cor: '#a8a29e' },
  ]
  const totalComp = Math.max(1, comp.reduce((s, c) => s + c.valor, 0))
  const prev = [atual, ...dados.previsao].map((x) => ({ mes: x.mes, divida: Number(x.divida_fim_mes) }))
  const proximo = dados.previsao[0]

  return (
    <div>
      <Revelar ordem={1}>
        <div className="folha p-5">
          <p className="text-[15px] font-medium text-soft">{saldo >= 0 ? `Sobrou em ${nome}` : `Faltou em ${nome}`}</p>
          <Dinheiro valor={Math.abs(saldo)} contar pausado={!pronto} className={`block text-[44px] font-bold leading-tight tracking-[-0.035em] ${saldo < 0 ? 'text-negative' : 'text-positive'}`} />
          {variacao != null && (
            <p className={`mt-1 flex items-center gap-1.5 text-[14.5px] font-medium ${variacao <= 0 ? 'text-positive' : 'text-negative'}`}>
              {variacao <= 0 ? <TrendingDown size={17} /> : <TrendingUp size={17} />}
              Gastou {Math.abs(Math.round(variacao * 100))}% {variacao <= 0 ? 'a menos' : 'a mais'} que em {nomeAnt}
            </p>
          )}
          <div className="mt-4 grid grid-cols-2 gap-2.5">
            <Bloco rotulo="Entrou" valor={reais(atual.entradas)} cor="text-positive" />
            <Bloco rotulo="Saiu" valor={reais(saidas)} />
            <Bloco rotulo="Dívida caiu" valor={reais(Math.max(0, Number(atual.reducao_divida)))} cor="text-positive" />
            <Bloco rotulo="Deve no fim do mês" valor={reais(atual.divida_fim_mes)} />
          </div>
        </div>
      </Revelar>

      <Revelar ordem={2}>
        <h2 className="mb-2.5 mt-8 px-1 text-[21px] font-bold tracking-tight">Últimos meses</h2>
        <div className="folha px-4 pb-3 pt-5">
          <BarrasMeses meses={dados.meses.map((x) => ({ mes: x.mes, entradas: Number(x.entradas), saidas: Number(x.saidas) }))} selecionado={mes} pronto={pronto} />
        </div>
      </Revelar>

      <Revelar ordem={3}>
        <h2 className="mb-2.5 mt-8 px-1 text-[21px] font-bold tracking-tight">Como saiu</h2>
        <div className="folha p-4">
          <div className="flex h-3.5 gap-[3px]">
            {comp.map((c, i) => (
              <m.span key={c.rotulo} className="h-full rounded-full" style={{ background: c.cor }}
                initial={{ flexGrow: 0.0001 }} animate={pronto ? { flexGrow: Math.max(0.0001, c.valor / totalComp) } : undefined}
                transition={{ type: 'spring', damping: 24, stiffness: 110, delay: 0.2 + i * 0.1 }} />
            ))}
          </div>
          <div className="mt-3.5 space-y-2">
            {comp.map((c) => (
              <div key={c.rotulo} className="flex items-center gap-2.5">
                <span className="size-2.5 rounded-full" style={{ background: c.cor }} />
                <span className="flex-1 text-[15px]">{c.rotulo}</span>
                <span className="text-[13px] text-faint">{Math.round((c.valor / totalComp) * 100)}%</span>
                <span className="num w-[110px] text-right text-[15px] font-semibold">{reais(c.valor)}</span>
              </div>
            ))}
          </div>
        </div>
      </Revelar>

      <Revelar ordem={4}>
        <h2 className="mb-2.5 mt-8 px-1 text-[21px] font-bold tracking-tight">Para onde foi</h2>
        <div className="folha p-4">
          <BarraCategorias itens={dados.categorias} pronto={pronto} limite={7} />
        </div>
      </Revelar>

      {dados.maiores.length > 0 && (
        <Revelar ordem={5}>
          <h2 className="mb-2.5 mt-8 px-1 text-[21px] font-bold tracking-tight">Maiores do mês</h2>
          <div className="folha divide-y divide-line overflow-hidden">
            {dados.maiores.map((p) => (
              <Link key={p.id} href={`/contas/${p.compromisso_id}`} className="toque flex items-center gap-3 px-4 py-3">
                <IconeCategoria icone={p.categoria_icone} cor={p.categoria_cor} tamanho={38} />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[15.5px] font-semibold">{p.descricao}</p>
                  <p className="truncate text-[13px] text-soft">{dataCurta(p.vencimento)}{p.cartao ? ` · ${p.cartao}` : ''}</p>
                </div>
                <Dinheiro valor={p.valor_efetivo} className="text-[15.5px] font-semibold" />
              </Link>
            ))}
          </div>
        </Revelar>
      )}

      <Revelar ordem={6}>
        <h2 className="mb-2.5 mt-8 px-1 text-[21px] font-bold tracking-tight">Próximos meses</h2>
        <div className="folha p-4">
          {proximo && (
            <p className="text-[15px] text-soft">
              Em {nomeMes(proximo.mes).split(' de ')[0]} já tem <b className="num whitespace-nowrap font-semibold text-fg">{reais(proximo.saidas)}</b> para pagar
              {Number(proximo.entradas) > 0 && <> e <b className="num whitespace-nowrap font-semibold text-positive">{reais(proximo.entradas)}</b> para entrar</>}.
            </p>
          )}
          <p className="mb-2 mt-4 text-[13px] font-semibold uppercase tracking-wide text-faint">Quanto vai dever</p>
          <AreaDivida pontos={prev} pronto={pronto} />
        </div>
      </Revelar>
    </div>
  )
}

function Bloco({ rotulo, valor, cor = '' }: { rotulo: string; valor: string; cor?: string }) {
  return (
    <div className="rounded-[16px] bg-surface-2 px-3.5 py-3">
      <p className="text-[12.5px] font-medium text-soft">{rotulo}</p>
      <p className={`num mt-0.5 truncate text-[17px] font-semibold ${cor}`}>{valor}</p>
    </div>
  )
}
