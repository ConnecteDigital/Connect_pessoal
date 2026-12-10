import Link from 'next/link'
import { CalendarCheck, Plus } from 'lucide-react'
import { getSessao } from '@/lib/sessao'
import { carregarInicio } from '@/lib/db/leituras'
import { diaDaSemana, nomeMes, partes } from '@/lib/domain/datas'
import { reais } from '@/lib/domain/dinheiro'
import { Revelar } from '@/components/ui/Revelar'
import { Secao } from '@/components/ui/Secao'
import { Painel } from '@/components/inicio/Painel'
import { Carteira } from '@/components/carteira/Carteira'
import { ReguaDoMes } from '@/components/inicio/ReguaCartao'
import { Divida } from '@/components/inicio/Divida'
import { CategoriasDoMes } from '@/components/inicio/Categorias'
import { GastosDeHoje } from '@/components/inicio/GastosDeHoje'
import { BotaoFalar } from '@/components/inicio/BotaoFalar'
import { BotaoConta } from '@/components/inicio/BotaoConta'
import { LinhaParcela } from '@/components/parcela/LinhaParcela'

function saudacao() {
  const hora = Number(new Intl.DateTimeFormat('pt-BR', { hour: 'numeric', hourCycle: 'h23', timeZone: 'America/Sao_Paulo' }).format(new Date()))
  return hora < 5 ? 'Boa noite' : hora < 12 ? 'Bom dia' : hora < 18 ? 'Boa tarde' : 'Boa noite'
}

export default async function Inicio() {
  const [sessao, d] = await Promise.all([getSessao(), carregarInicio()])
  // "Marcos e Ana" (conta da família) aparece inteiro; nome de uma pessoa, só o primeiro
  const nomeTodo = sessao?.perfil.nome?.trim() ?? ''
  const nome = / e /i.test(nomeTodo) ? nomeTodo : nomeTodo.split(' ')[0]
  const apelidoBruto = (sessao?.perfil.config as { apelido?: unknown } | null)?.apelido
  const apelido = typeof apelidoBruto === 'string' ? apelidoBruto : null
  const { dia } = partes(d.hoje)
  const mes = nomeMes(d.hoje).split(' ')[0]
  const totalCartoes = d.carteira.reduce((s, c) => s + c.aberta.total + (c.fechada?.em_aberto ?? 0), 0)
  const proximas = d.proximas.slice(0, 6)
  const gastoHoje = d.gastosDeHoje.reduce((s, p) => s + Number(p.valor) * (p.total_parcelas && p.total_parcelas > 1 ? p.total_parcelas : 1), 0)

  return (
    <main className="pt-seguro pb-abas px-4">
      <Revelar ordem={0}>
        <header className="flex items-center justify-between pb-5 pt-3">
          <div className="min-w-0">
            <p className="text-[13px] font-semibold uppercase tracking-wide text-faint">
              {apelido && <span className="text-primary-ink">{apelido} · </span>}{diaDaSemana(d.hoje)}, {dia} de {mes}
            </p>
            <h1 className="truncate text-[32px] font-bold leading-tight tracking-[-0.03em]">{saudacao()}{nome ? `, ${nome}` : ''}</h1>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <BotaoFalar />
            <BotaoConta />
          </div>
        </header>
      </Revelar>

      <Revelar ordem={1}>
        <Painel r={d.resumo} mesNome={mes} />
      </Revelar>

      <Revelar ordem={2} className="mt-8">
        <Secao
          titulo="Cartões"
          extra={d.carteira.length ? (
            <span className="flex items-center gap-2.5">
              <span className="num text-[15px] font-semibold text-soft">{reais(totalCartoes)}</span>
              <Link href="/ajustes?novo=cartao" aria-label="Adicionar cartão" className="toque grid size-8 place-items-center rounded-full bg-chip text-primary-ink">
                <Plus size={18} strokeWidth={2.4} />
              </Link>
            </span>
          ) : undefined}
        >
          <Carteira cartoes={d.carteira} />
        </Secao>
      </Revelar>

      <Revelar ordem={3} className="mt-8">
        <Secao titulo={`Seu ${mes}`} href="/agenda" extra="Agenda">
          <div className="folha px-3 pb-3 pt-4">
            <ReguaDoMes hoje={d.hoje} parcelas={d.doMes} />
          </div>
        </Secao>
      </Revelar>

      <Revelar ordem={4} className="mt-8">
        <Secao titulo="Próximos dias" href="/agenda">
          {proximas.length ? (
            <div className="folha divide-y divide-line overflow-hidden">
              {proximas.map((p) => <LinhaParcela key={p.id} p={p} hoje={d.hoje} />)}
            </div>
          ) : (
            <div className="folha flex items-center gap-3 p-4 text-soft">
              <CalendarCheck size={22} className="text-positive" />
              <span className="text-[15px]">Nada vencendo nos próximos 7 dias.</span>
            </div>
          )}
        </Secao>
      </Revelar>

      {d.gastosDeHoje.length > 0 && (
        <Revelar ordem={5} className="mt-8">
          <Secao titulo="Gastos de hoje" extra={<span className="num text-[15px] font-semibold text-soft">{reais(gastoHoje)}</span>}>
            <GastosDeHoje itens={d.gastosDeHoje} />
          </Secao>
        </Revelar>
      )}

      <Revelar ordem={6} className="mt-8">
        <Secao titulo="Dívidas">
          <Divida total={Number(d.resumo?.divida_total ?? 0)} pontos={d.dividaPrevista} terminaEm={d.dividaTerminaEm} />
        </Secao>
      </Revelar>

      <Revelar ordem={7} className="mt-8">
        <Secao titulo={`Para onde foi em ${mes}`} href="/balanco" extra="Balanço">
          <div className="folha p-4">
            <CategoriasDoMes itens={d.categoriasDoMes} />
          </div>
        </Secao>
      </Revelar>
    </main>
  )
}
