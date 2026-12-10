import { compromissos } from '@/lib/db/leituras'
import type { CompromissoView } from '@/lib/types'
import { reais } from '@/lib/domain/dinheiro'
import { Cabecalho } from '@/components/ui/Cabecalho'
import { Revelar } from '@/components/ui/Revelar'
import { AbasContas, type AbaContas } from '@/components/contas/AbasContas'
import { ContaLinha } from '@/components/contas/ContaLinha'
import { BotaoNovo } from '@/components/contas/BotaoNovo'

export const metadata = { title: 'Contas · Connect Controle' }

export default async function Contas({ searchParams }: { searchParams: Promise<{ ver?: string }> }) {
  const { ver } = await searchParams
  const aba: AbaContas = ver === 'parceladas' || ver === 'entradas' ? ver : 'fixas'
  const todas = await compromissos()

  const filtro = (c: CompromissoView) =>
    aba === 'entradas' ? c.natureza === 'entrada'
      : aba === 'parceladas' ? c.natureza === 'saida' && c.tipo === 'parcelada'
        : c.natureza === 'saida' && c.tipo === 'fixa'
  const lista = todas.filter(filtro)
  const ativas = lista.filter((c) => c.situacao === 'ativa')
  const antigas = lista.filter((c) => c.situacao !== 'ativa')

  const resumo = aba === 'parceladas'
    ? { rotulo: 'Falta pagar', valor: ativas.reduce((s, c) => s + Number(c.valor_aberto), 0), extra: `${ativas.length} ${ativas.length === 1 ? 'compra' : 'compras e financiamentos'}` }
    : aba === 'entradas'
      ? { rotulo: 'Entra todo mês', valor: ativas.filter((c) => c.tipo === 'fixa').reduce((s, c) => s + Number(c.valor_parcela), 0), extra: 'salário e entradas fixas' }
      : { rotulo: 'Custo fixo por mês', valor: ativas.reduce((s, c) => s + Number(c.valor_parcela), 0), extra: `${ativas.length} ${ativas.length === 1 ? 'conta' : 'contas'} todo mês` }

  return (
    <main className="pt-seguro pb-abas px-4">
      <Revelar>
        <Cabecalho titulo="Contas" direita={<BotaoNovo aba={aba} />} />
      </Revelar>
      <Revelar ordem={1}>
        <AbasContas ativa={aba} />
      </Revelar>
      <Revelar ordem={2} key={aba}>
        <div className="mt-5 px-1">
          <p className="text-[14px] font-medium text-soft">{resumo.rotulo}</p>
          <p className="num text-[34px] font-bold tracking-tight">{reais(resumo.valor)}</p>
          <p className="text-[14px] text-soft">{resumo.extra}</p>
        </div>
        {ativas.length > 0 ? (
          <div className="folha mt-4 divide-y divide-line overflow-hidden">
            {ativas.map((c) => <ContaLinha key={c.id} c={c} />)}
          </div>
        ) : (
          <p className="folha mt-4 p-6 text-center text-[15px] text-soft">
            {aba === 'parceladas' ? 'Nenhuma compra parcelada. Use o + para lançar.' : aba === 'entradas' ? 'Cadastre seu salário pelo +, como entrada “Todo mês”.' : 'Nenhuma conta fixa ainda. Luz, água, aluguel… use o +.'}
          </p>
        )}
        {antigas.length > 0 && (
          <>
            <h2 className="mb-2 mt-7 px-1 text-[13px] font-semibold uppercase tracking-wide text-faint">{aba === 'parceladas' ? 'Quitadas' : 'Encerradas'}</h2>
            <div className="folha divide-y divide-line overflow-hidden opacity-80">
              {antigas.slice(0, 20).map((c) => <ContaLinha key={c.id} c={c} />)}
            </div>
          </>
        )}
      </Revelar>
    </main>
  )
}
