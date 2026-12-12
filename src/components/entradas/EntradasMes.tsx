import Link from 'next/link'
import { ChevronLeft, ChevronRight, Landmark, Plus } from 'lucide-react'
import type { CompromissoView, ParcelaView } from '@/lib/types'
import { dataCurta, inicioMes, nomeMes, somarMeses, type Iso } from '@/lib/domain/datas'
import { reais } from '@/lib/domain/dinheiro'
import { contaSugerida, type UsoConta } from '@/lib/domain/recebimento'
import { Dinheiro } from '@/components/ui/Dinheiro'
import { LinhaParcela } from '@/components/parcela/LinhaParcela'
import { ContaLinha } from '@/components/contas/ContaLinha'
import { LinhaUsoConta } from '@/components/recebimento/UsoConta'

/**
 * Aba "Entradas": o que entrou no mês (e o que ainda vai entrar), separado
 * por conta/CNPJ com o limite de cada uma, e as entradas fixas.
 */
export function EntradasMes({ mes, hoje, entradas, contas, fixas }: {
  mes: Iso
  hoje: Iso
  entradas: ParcelaView[]
  contas: UsoConta[]
  fixas: CompromissoView[]
}) {
  const recebido = entradas.filter((e) => e.pago_em).reduce((s, e) => s + Number(e.valor_efetivo), 0)
  const previsto = entradas.reduce((s, e) => s + Number(e.valor_efetivo), 0)
  const falta = previsto - recebido
  const semConta = entradas.filter((e) => !e.conta_recebimento_id).reduce((s, e) => s + Number(e.valor_efetivo), 0)
  const sugerida = inicioMes(hoje) === mes ? contaSugerida(contas) : null
  const todasBatidas = contas.some((c) => c.limite_mensal) && !sugerida && inicioMes(hoje) === mes
  const ativas = contas.filter((c) => !c.arquivada || c.previsto > 0)
  const link = (n: number) => `/contas?ver=entradas&mes=${somarMeses(mes, n).slice(0, 7)}`
  const nome = nomeMes(mes).split(' de ')[0]
  const ano = mes.slice(0, 4)

  return (
    <>
      <div className="mt-5 flex items-center justify-between px-1">
        <div>
          <p className="text-[14px] font-medium text-soft">Entrou em {nome}{ano !== hoje.slice(0, 4) ? ` de ${ano}` : ''}</p>
          <Dinheiro valor={recebido} className="block text-[34px] font-bold tracking-tight text-positive" />
          <p className="text-[14px] text-soft">
            {falta > 0 ? <>+ <span className="num font-semibold text-fg">{reais(falta)}</span> ainda vai entrar · {reais(previsto)} no mês</> : `${entradas.length} ${entradas.length === 1 ? 'entrada' : 'entradas'}`}
          </p>
        </div>
        <div className="flex items-center gap-1 self-start pt-1">
          <Link href={link(-1)} replace scroll={false} aria-label="Mês anterior" className="toque grid size-9 place-items-center rounded-full bg-surface shadow-sombra"><ChevronLeft size={20} /></Link>
          <Link href={link(1)} replace scroll={false} aria-label="Próximo mês" className="toque grid size-9 place-items-center rounded-full bg-surface shadow-sombra"><ChevronRight size={20} /></Link>
        </div>
      </div>

      {/* por conta / CNPJ */}
      {ativas.length > 0 ? (
        <section className="mt-6">
          <div className="mb-2 flex items-end justify-between px-1">
            <h2 className="text-[13px] font-semibold uppercase tracking-wide text-faint">Por conta</h2>
            <Link href="/ajustes#recebe" className="toque text-[14px] font-medium text-primary-ink">Editar</Link>
          </div>
          {todasBatidas && (
            <p className="mb-2 rounded-[16px] bg-negative-soft px-4 py-3 text-[14px] font-medium text-negative">
              Todas as contas bateram o limite deste mês.
            </p>
          )}
          <div className="folha divide-y divide-line overflow-hidden">
            {ativas.map((u, i) => (
              <div key={u.id} className="px-4 py-3.5"><LinhaUsoConta u={u} sugerida={sugerida?.id === u.id} atraso={0.2 + i * 0.08} /></div>
            ))}
            {semConta > 0 && (
              <div className="flex items-center gap-3 px-4 py-3.5">
                <span className="grid size-10 shrink-0 place-items-center rounded-[12px] bg-chip text-soft"><Landmark size={19} /></span>
                <div className="min-w-0 flex-1">
                  <p className="text-[16px] font-semibold">Sem conta escolhida</p>
                  <p className="text-[13px] text-soft">toque numa entrada para dizer onde caiu</p>
                </div>
                <Dinheiro valor={semConta} className="text-[15px] font-semibold" />
              </div>
            )}
          </div>
        </section>
      ) : (
        <Link href="/ajustes?novo=conta" className="toque folha mt-6 flex items-center gap-3 p-4">
          <span className="grid size-11 shrink-0 place-items-center rounded-[13px] bg-positive-soft text-positive"><Landmark size={21} /></span>
          <span className="min-w-0 flex-1">
            <span className="block text-[16px] font-semibold">Separar por conta ou CNPJ</span>
            <span className="block text-[13px] leading-snug text-soft">Cadastre onde o dinheiro cai e o limite por mês de cada uma.</span>
          </span>
          <Plus size={20} className="text-primary-ink" />
        </Link>
      )}

      {/* as entradas do mês */}
      <h2 className="mb-2 mt-7 px-1 text-[13px] font-semibold uppercase tracking-wide text-faint">Entradas de {nome}</h2>
      {entradas.length ? (
        <div className="folha divide-y divide-line overflow-hidden">
          {entradas.map((p) => (
            <LinhaParcela
              key={p.id}
              p={p}
              hoje={hoje}
              subtitulo={[p.conta_recebimento ?? p.categoria, p.pago_em ? `caiu ${dataCurta(p.pago_em)}` : `previsto ${dataCurta(p.vencimento)}`].filter(Boolean).join(' · ')}
            />
          ))}
        </div>
      ) : (
        <p className="folha p-6 text-center text-[15px] text-soft">Nenhuma entrada em {nome}. Use o + para lançar.</p>
      )}

      {fixas.length > 0 && (
        <>
          <h2 className="mb-2 mt-7 px-1 text-[13px] font-semibold uppercase tracking-wide text-faint">Entram todo mês</h2>
          <div className="folha divide-y divide-line overflow-hidden">
            {fixas.map((c) => <ContaLinha key={c.id} c={c} />)}
          </div>
        </>
      )}
    </>
  )
}
