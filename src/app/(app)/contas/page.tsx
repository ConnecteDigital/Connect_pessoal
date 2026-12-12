import { compromissos, entradasDoMes, usoDasContasNoMes } from '@/lib/db/leituras'
import { hojeBrasil, inicioMes, isoValido } from '@/lib/domain/datas'
import { EntradasMes } from '@/components/entradas/EntradasMes'
import type { CompromissoView } from '@/lib/types'
import { reais } from '@/lib/domain/dinheiro'
import { Cabecalho } from '@/components/ui/Cabecalho'
import { Revelar } from '@/components/ui/Revelar'
import { AbasContas, type AbaContas } from '@/components/contas/AbasContas'
import { ContaLinha } from '@/components/contas/ContaLinha'
import { BotaoNovo } from '@/components/contas/BotaoNovo'

export const metadata = { title: 'Contas · Connect Controle' }

export default async function Contas({ searchParams }: { searchParams: Promise<{ ver?: string; mes?: string }> }) {
  const { ver, mes: mesPedido } = await searchParams
  const aba: AbaContas = ver === 'parceladas' || ver === 'entradas' ? ver : 'fixas'
  const hoje = hojeBrasil()
  const mes = isoValido(`${mesPedido}-01`) ? `${mesPedido}-01` : inicioMes(hoje)
  const [todas, entradas, contas] = await Promise.all([
    compromissos(),
    aba === 'entradas' ? entradasDoMes(mes) : Promise.resolve([]),
    aba === 'entradas' ? usoDasContasNoMes(mes, true) : Promise.resolve([]),
  ])

  if (aba === 'entradas') {
    const fixas = todas.filter((c) => c.natureza === 'entrada' && c.tipo === 'fixa' && c.situacao === 'ativa')
    return (
      <main className="pt-seguro pb-abas px-4">
        <Revelar>
          <Cabecalho titulo="Contas" direita={<BotaoNovo aba={aba} />} />
        </Revelar>
        <Revelar ordem={1}>
          <AbasContas ativa={aba} />
        </Revelar>
        <Revelar ordem={2} key={mes}>
          <EntradasMes mes={mes} hoje={hoje} entradas={entradas} contas={contas} fixas={fixas} />
        </Revelar>
      </main>
    )
  }

  const filtro = (c: CompromissoView) =>
    aba === 'parceladas' ? c.natureza === 'saida' && c.tipo === 'parcelada' : c.natureza === 'saida' && c.tipo === 'fixa'
  const lista = todas.filter(filtro)
  const ativas = lista.filter((c) => c.situacao === 'ativa')
  const antigas = lista.filter((c) => c.situacao !== 'ativa')

  const resumo = aba === 'parceladas'
    ? { rotulo: 'Falta pagar', valor: ativas.reduce((s, c) => s + Number(c.valor_aberto), 0), extra: `${ativas.length} ${ativas.length === 1 ? 'compra' : 'compras e financiamentos'}` }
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
            {aba === 'parceladas' ? 'Nenhuma compra parcelada. Use o + para lançar.' : 'Nenhuma conta fixa ainda. Luz, água, aluguel… use o +.'}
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
