'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { m } from 'motion/react'
import { Pencil } from 'lucide-react'
import type { CompromissoView, ContaRecebimento, ParcelaView } from '@/lib/types'
import { dataBr, dataCurta, mesesEntre, nomeMes, quando, somarMeses, type Iso } from '@/lib/domain/datas'
import { lerValor, reais } from '@/lib/domain/dinheiro'
import { ROTULO_TIPO } from '@/lib/domain/lancamento'
import { alterarConta, definirFim, encerrarConta, excluirConta, quitarConta, reativarConta } from '@/app/actions/lancamentos'
import { Cabecalho } from '@/components/ui/Cabecalho'
import { Revelar } from '@/components/ui/Revelar'
import { IconeCategoria } from '@/components/ui/IconeCategoria'
import { Dinheiro } from '@/components/ui/Dinheiro'
import { Sheet } from '@/components/ui/Sheet'
import { useToast } from '@/components/ui/Toast'
import { useApp } from '@/components/shell/AppShell'
import { LinhaParcela } from '@/components/parcela/LinhaParcela'
import { IconeConta } from '@/components/recebimento/UsoConta'

type Confirmar = null | 'quitar' | 'encerrar' | 'excluir'

const ATALHOS_VEZES = [12, 24, 36, 48, 60, 72]

export function ContaDetalhe({ conta: c, parcelas, hoje, contas = [] }: { conta: CompromissoView; parcelas: ParcelaView[]; hoje: Iso; contas?: ContaRecebimento[] }) {
  const router = useRouter()
  const toast = useToast()
  const { pronto } = useApp()
  const [enviando, start] = useTransition()
  const [confirmar, setConfirmar] = useState<Confirmar>(null)
  const [editando, setEditando] = useState(false)
  const [todas, setTodas] = useState(false)
  const [definindoFim, setDefinindoFim] = useState(false)
  const parcelada = c.tipo === 'parcelada'
  const fixa = c.tipo === 'fixa'
  const entrada = c.natureza === 'entrada'
  const total = c.num_parcelas ?? 0
  const pct = parcelada && total ? c.parcelas_pagas / total : 0

  const abertas = parcelas.filter((p) => !p.pago_em)
  const pagas = parcelas.filter((p) => p.pago_em).reverse()

  const executar = (f: () => Promise<{ ok: boolean; erro?: string }>, msg: string, depois?: () => void) => {
    start(async () => {
      const r = await f()
      if (!r.ok) return toast(r.erro ?? 'Não deu certo.', 'erro')
      toast(msg)
      setConfirmar(null)
      setEditando(false)
      if (depois) depois()
      else router.refresh()
    })
  }

  // nas linhas desta conta o nome se repete: mostra o mês e a parcela
  const rotulos = (p: ParcelaView) => {
    const mes = nomeMes(p.vencimento)
    return {
      titulo: parcelada ? `Parcela ${p.numero}` : mes.charAt(0).toUpperCase() + mes.slice(1),
      subtitulo: p.pago_em
        ? `${entrada ? 'recebida' : 'paga'} em ${dataBr(p.pago_em)}`
        : `${p.vencimento < hoje ? 'venceu' : 'vence'} ${p.vencimento.slice(0, 4) === hoje.slice(0, 4) ? dataCurta(p.vencimento) : dataBr(p.vencimento)}${p.vencimento >= hoje ? ` · ${quando(p.vencimento, hoje).toLowerCase()}` : ''}`,
    }
  }

  const R = 54
  const C = 2 * Math.PI * R

  return (
    <main className="pt-seguro pb-abas px-4">
      <Revelar>
        <Cabecalho
          voltar={{ href: `/contas?ver=${entrada ? 'entradas' : parcelada ? 'parceladas' : 'fixas'}`, rotulo: 'Contas' }}
          titulo=""
          direita={<button onClick={() => setEditando(true)} className="toque flex items-center gap-1.5 rounded-full bg-surface px-3.5 py-1.5 text-[15px] font-semibold shadow-sombra"><Pencil size={15} /> Editar</button>}
        />
      </Revelar>

      <Revelar ordem={1}>
        <div className="-mt-6 flex flex-col items-center text-center">
          {parcelada ? (
            <div className="relative grid size-[136px] place-items-center">
              <svg viewBox="0 0 136 136" className="absolute inset-0 -rotate-90">
                <circle cx="68" cy="68" r={R} fill="none" stroke="var(--chip)" strokeWidth="10" />
                <m.circle
                  cx="68" cy="68" r={R} fill="none" stroke="var(--primary)" strokeWidth="10" strokeLinecap="round"
                  strokeDasharray={C}
                  initial={{ strokeDashoffset: C }}
                  animate={pronto ? { strokeDashoffset: C * (1 - pct) } : undefined}
                  transition={{ duration: 1.2, ease: [0.16, 1, 0.3, 1], delay: 0.2 }}
                />
              </svg>
              <div>
                <p className="num text-[28px] font-bold leading-none tracking-tight">{c.parcelas_pagas}<span className="text-[17px] text-faint">/{total}</span></p>
                <p className="mt-1 text-[12px] font-medium text-soft">pagas</p>
              </div>
            </div>
          ) : (
            <IconeCategoria icone={c.categoria_icone} cor={c.categoria_cor} tamanho={72} />
          )}
          <h1 className="mt-4 text-[28px] font-bold leading-tight tracking-[-0.03em]">{c.descricao}</h1>
          <p className="mt-0.5 text-[15px] text-soft">
            {c.categoria ?? 'Sem categoria'} · {fixa ? (entrada ? 'entra todo mês' : `todo dia ${c.dia_vencimento}`) : ROTULO_TIPO[c.tipo as keyof typeof ROTULO_TIPO]}{c.cartao ? ` · ${c.cartao}` : ''}{c.conta_recebimento ? ` · ${c.conta_recebimento}` : ''}
          </p>
          <Dinheiro valor={c.valor_parcela} sinal={entrada ? '+' : undefined} className={`mt-3 text-[40px] font-bold tracking-tight ${entrada ? 'text-positive' : ''}`} />
          {parcelada && <p className="text-[14px] text-soft">por parcela · total {reais(c.valor_total)}</p>}
          {c.situacao !== 'ativa' && (
            <span className="mt-2 rounded-full bg-chip px-3 py-1 text-[13px] font-semibold text-soft">{c.situacao === 'quitada' ? 'Quitada' : 'Encerrada'}</span>
          )}
        </div>
      </Revelar>

      {parcelada && (
        <Revelar ordem={2}>
          <div className="mt-6 grid grid-cols-3 gap-2">
            <Info rotulo="Falta" valor={<Dinheiro valor={c.valor_aberto} centavos={false} />} destaque />
            <Info rotulo="Já pago" valor={<Dinheiro valor={c.valor_pago} centavos={false} />} />
            <Info rotulo="Termina" valor={c.termina_em ? nomeMes(c.termina_em, true) : '—'} />
          </div>
        </Revelar>
      )}

      <Revelar ordem={3}>
        {abertas.length > 0 && (
          <section className="mt-7">
            <h2 className="mb-2 px-1 text-[13px] font-semibold uppercase tracking-wide text-faint">{fixa ? 'Próximos meses' : 'Em aberto'}</h2>
            <div className="folha divide-y divide-line overflow-hidden">
              {abertas.slice(0, todas ? 120 : 6).map((p) => <LinhaParcela key={p.id} p={p} hoje={hoje} {...rotulos(p)} />)}
            </div>
            {abertas.length > 6 && !todas && (
              <button onClick={() => setTodas(true)} className="toque mt-2 w-full py-2 text-[15px] font-medium text-primary-ink">Ver as {abertas.length} parcelas</button>
            )}
          </section>
        )}
        {pagas.length > 0 && (
          <section className="mt-7">
            <h2 className="mb-2 px-1 text-[13px] font-semibold uppercase tracking-wide text-faint">{entrada ? 'Recebidas' : 'Pagas'}</h2>
            <div className="folha divide-y divide-line overflow-hidden">
              {pagas.slice(0, 24).map((p) => <LinhaParcela key={p.id} p={p} hoje={hoje} {...rotulos(p)} />)}
            </div>
          </section>
        )}
      </Revelar>

      <Revelar ordem={4}>
        <div className="mt-8 flex flex-col gap-2">
          {parcelada && c.situacao === 'ativa' && !c.cartao_id && (
            <button onClick={() => setConfirmar('quitar')} className="toque folha h-[52px] text-[16px] font-semibold text-primary-ink">Quitar tudo agora</button>
          )}
          {fixa && !entrada && c.situacao === 'ativa' && (
            <button onClick={() => setDefinindoFim(true)} className="toque folha h-[52px] text-[16px] font-semibold text-primary-ink">Definir quando termina</button>
          )}
          {fixa && c.situacao === 'ativa' && (
            <button onClick={() => setConfirmar('encerrar')} className="toque folha h-[52px] text-[16px] font-semibold">{entrada ? 'Parar esta entrada' : 'Encerrar conta (parar de cobrar)'}</button>
          )}
          {fixa && c.situacao === 'encerrada' && (
            <button disabled={enviando} onClick={() => executar(() => reativarConta(c.id), 'Conta reativada')} className="toque folha h-[52px] text-[16px] font-semibold text-primary-ink">Reativar</button>
          )}
          <button onClick={() => setConfirmar('excluir')} className="toque h-[48px] text-[16px] font-medium text-negative">Apagar conta</button>
        </div>
        <p className="mt-2 text-center text-[12px] text-faint">criada em {dataBr(c.criado_em.slice(0, 10))}{c.origem === 'ia' ? ' · por áudio' : ''}</p>
      </Revelar>

      <Sheet
        aberto={!!confirmar}
        aoFechar={() => setConfirmar(null)}
        titulo={confirmar === 'quitar' ? 'Quitar tudo' : confirmar === 'encerrar' ? 'Encerrar' : 'Apagar conta'}
        rodape={
          <button
            disabled={enviando}
            onClick={() => {
              if (confirmar === 'quitar') executar(() => quitarConta(c.id), 'Conta quitada')
              else if (confirmar === 'encerrar') executar(() => encerrarConta(c.id), 'Conta encerrada')
              else executar(() => excluirConta(c.id), 'Conta apagada', () => { router.replace('/contas'); router.refresh() })
            }}
            className={`toque h-[52px] w-full rounded-[16px] text-[17px] font-semibold text-white disabled:opacity-60 ${confirmar === 'excluir' ? 'bg-negative' : 'bg-primary'}`}
          >
            {enviando ? 'Salvando…' : confirmar === 'quitar' ? `Pagar ${reais(c.valor_aberto)} hoje` : confirmar === 'encerrar' ? 'Encerrar a partir do mês que vem' : 'Apagar de vez'}
          </button>
        }
      >
        <p className="pb-4 pt-1 text-[16px] text-soft">
          {confirmar === 'quitar' && `As ${c.parcelas_abertas} parcelas que faltam ficam pagas hoje (antecipação).`}
          {confirmar === 'encerrar' && 'Este mês continua. Do mês que vem em diante ela não aparece mais. Dá para reativar depois.'}
          {confirmar === 'excluir' && 'Apaga a conta e todas as parcelas, inclusive as já pagas (o histórico do balanço muda). Para só parar de cobrar, use “Encerrar”.'}
        </p>
      </Sheet>

      {fixa && (
        <DefinirFim aberto={definindoFim} aoFechar={() => setDefinindoFim(false)} c={c} parcelas={parcelas} enviando={enviando}
          aoSalvar={(n) => executar(() => definirFim(c.id, n), `Agora são ${n} parcelas`, () => { setDefinindoFim(false); router.refresh() })} />
      )}

      <Editar aberto={editando} aoFechar={() => setEditando(false)} c={c} contas={contas} enviando={enviando}
        aoSalvar={(campos) => executar(() => alterarConta(c.id, campos), 'Conta atualizada')} />
    </main>
  )
}

function Info({ rotulo, valor, destaque = false }: { rotulo: string; valor: React.ReactNode; destaque?: boolean }) {
  return (
    <div className="folha px-3 py-2.5 text-center">
      <p className="text-[12px] font-medium text-soft">{rotulo}</p>
      <p className={`num truncate text-[15.5px] font-semibold ${destaque ? 'text-primary-ink' : ''}`}>{valor}</p>
    </div>
  )
}

function Editar({ aberto, aoFechar, c, contas, enviando, aoSalvar }: {
  aberto: boolean
  aoFechar: () => void
  c: CompromissoView
  contas: ContaRecebimento[]
  enviando: boolean
  aoSalvar: (campos: Record<string, unknown>) => void
}) {
  const [descricao, setDescricao] = useState(c.descricao)
  const [valor, setValor] = useState(String(c.valor_parcela).replace('.', ','))
  const [dia, setDia] = useState(String(c.dia_vencimento ?? ''))
  const [conta, setConta] = useState<string | null>(c.conta_recebimento_id)
  const entrada = c.natureza === 'entrada'

  const salvar = () => {
    const campos: Record<string, unknown> = {}
    if (entrada && conta !== c.conta_recebimento_id) campos.conta_recebimento_id = conta ?? ''
    if (descricao.trim() && descricao.trim() !== c.descricao) campos.descricao = descricao.trim()
    const v = lerValor(valor)
    if (v == null || v <= 0) return
    if (v !== Number(c.valor_parcela)) campos.valor = v
    const d = Number(dia)
    if (c.tipo !== 'unica' && !c.cartao_id && d && d !== c.dia_vencimento) campos.dia_vencimento = d
    if (!Object.keys(campos).length) return aoFechar()
    aoSalvar(campos)
  }

  const campo = 'w-40 rounded-[9px] bg-chip px-2.5 py-1.5 text-right text-[16px] font-medium outline-none'
  return (
    <Sheet aberto={aberto} aoFechar={aoFechar} titulo="Editar conta" rodape={
      <button disabled={enviando} onClick={salvar} className="toque h-[52px] w-full rounded-[16px] bg-primary text-[17px] font-semibold text-on-primary disabled:opacity-60">{enviando ? 'Salvando…' : 'Salvar'}</button>
    }>
      <div className="folha divide-y divide-line">
        <label className="flex h-[54px] items-center justify-between gap-3 px-4">
          <span className="text-[16px]">Nome</span>
          <input value={descricao} onChange={(e) => setDescricao(e.target.value)} maxLength={120} className={campo} />
        </label>
        <label className="flex h-[54px] items-center justify-between gap-3 px-4">
          <span className="text-[16px]">{c.tipo === 'parcelada' ? 'Valor da parcela' : 'Valor'}</span>
          <input inputMode="decimal" value={valor} onChange={(e) => setValor(e.target.value)} className={`num ${campo}`} />
        </label>
        {c.tipo !== 'unica' && !c.cartao_id && (
          <label className="flex h-[54px] items-center justify-between gap-3 px-4">
            <span className="text-[16px]">Dia do vencimento</span>
            <input inputMode="numeric" value={dia} onChange={(e) => setDia(e.target.value.replace(/\D/g, '').slice(0, 2))} className={`num w-20 ${campo.replace('w-40 ', '')}`} />
          </label>
        )}
      </div>
      {entrada && contas.length > 0 && (
        <>
          <p className="mb-2 mt-5 px-1 text-[13px] font-semibold uppercase tracking-wide text-faint">Caiu em qual conta</p>
          <div className="folha divide-y divide-line overflow-hidden">
            {contas.map((k) => (
              <button key={k.id} onClick={() => setConta(conta === k.id ? null : k.id)} className="toque flex w-full items-center gap-3 px-4 py-2.5 text-left">
                <IconeConta cor={k.cor} tamanho={34} />
                <span className="min-w-0 flex-1 truncate text-[16px] font-medium">{k.nome}{k.banco ? <span className="text-soft"> · {k.banco}</span> : null}</span>
                <span className={`grid size-6 place-items-center rounded-full border-2 ${conta === k.id ? 'border-positive bg-positive' : 'border-line-strong'}`}>
                  {conta === k.id && <span className="size-2 rounded-full bg-white" />}
                </span>
              </button>
            ))}
          </div>
        </>
      )}
      <p className="mt-3 px-1 text-[13px] text-soft">Valor e dia mudam as parcelas em aberto a partir deste mês. As já pagas continuam como estão.</p>
    </Sheet>
  )
}

/** Conta "todo mês" que tem fim (financiamento, consórcio): escolhe o último mês ou quantas vezes. */
function DefinirFim({ aberto, aoFechar, c, parcelas, enviando, aoSalvar }: {
  aberto: boolean
  aoFechar: () => void
  c: CompromissoView
  parcelas: ParcelaView[]
  enviando: boolean
  aoSalvar: (total: number) => void
}) {
  // conta desde a 1ª parcela lançada aqui
  const primeira = parcelas[0]?.vencimento ?? c.primeiro_vencimento
  const ultimaPaga = Math.max(0, ...parcelas.filter((p) => p.pago_em).map((p) => p.numero))
  const [vezes, setVezes] = useState(Math.max(12, ultimaPaga))
  const ultimo = somarMeses(primeira, vezes - 1)
  return (
    <Sheet aberto={aberto} aoFechar={aoFechar} titulo="Quando termina?" rodape={
      <button disabled={enviando || vezes < Math.max(1, ultimaPaga)} onClick={() => aoSalvar(vezes)} className="toque h-[52px] w-full rounded-[16px] bg-primary text-[17px] font-semibold text-on-primary disabled:opacity-60">
        {enviando ? 'Salvando…' : `${vezes}x de ${reais(c.valor_parcela)}`}
      </button>
    }>
      <p className="pb-3 pt-1 text-[15px] text-soft">
        Contando da 1ª, que venceu em {dataCurta(primeira)}. O app lança todas as parcelas até o fim e mostra quanto falta.
      </p>
      <div className="folha divide-y divide-line">
        <label className="flex h-[54px] items-center justify-between gap-3 px-4">
          <span className="text-[16px]">Última parcela</span>
          <input
            type="month"
            value={ultimo.slice(0, 7)}
            min={primeira.slice(0, 7)}
            onChange={(e) => {
              if (!e.target.value) return
              const n = mesesEntre(primeira, `${e.target.value}-01`) + 1
              if (n >= 1 && n <= 480) setVezes(n)
            }}
            className="rounded-[9px] bg-chip px-2.5 py-1 text-[16px] font-medium text-fg outline-none"
          />
        </label>
        <div className="flex h-[56px] items-center justify-between gap-3 px-4">
          <span className="text-[16px]">Quantas vezes</span>
          <div className="flex items-center gap-1 rounded-full bg-chip p-1">
            <button onClick={() => setVezes(Math.max(1, vezes - 1))} className="toque grid size-8 place-items-center rounded-full bg-surface text-[18px] font-semibold" aria-label="Menos">−</button>
            <span className="num min-w-12 text-center text-[17px] font-semibold">{vezes}x</span>
            <button onClick={() => setVezes(Math.min(480, vezes + 1))} className="toque grid size-8 place-items-center rounded-full bg-surface text-[18px] font-semibold" aria-label="Mais">+</button>
          </div>
        </div>
      </div>
      <div className="sem-barra -mx-5 mt-3 flex gap-1.5 overflow-x-auto px-5">
        {ATALHOS_VEZES.map((n) => (
          <button key={n} onClick={() => setVezes(n)} className={`toque h-8 shrink-0 rounded-full px-3 text-[14px] font-semibold ${vezes === n ? 'bg-ink text-on-ink' : 'bg-chip text-soft'}`}>{n}x</button>
        ))}
      </div>
      <p className="mt-3 px-1 text-[14px] text-soft">
        Termina em <b className="text-fg">{nomeMes(ultimo)}</b> · total {reais(Number(c.valor_parcela) * vezes)}
        {ultimaPaga > vezes ? <span className="text-negative"> · já tem {ultimaPaga} pagas</span> : null}
      </p>
    </Sheet>
  )
}
