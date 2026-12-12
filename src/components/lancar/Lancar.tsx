'use client'

import { useMemo, useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { AnimatePresence, m } from 'motion/react'
import { Check, ChevronDown, Mic, Minus, Plus, Trash2 } from 'lucide-react'
import type { Cartao, Categoria } from '@/lib/types'
import { dataCurta, hojeBrasil, mesesEntre, nomeMes, somarMeses, type Iso } from '@/lib/domain/datas'
import { reais } from '@/lib/domain/dinheiro'
import { simularParcelas, vencimentoFatura, type Natureza, type TipoCompromisso } from '@/lib/domain/parcelas'
import { ROTULO_FORMA, validarLancamento, type FormaPagamento, type NovoLancamento } from '@/lib/domain/lancamento'
import { criarLancamento, criarLancamentos } from '@/app/actions/lancamentos'
import { Sheet } from '@/components/ui/Sheet'
import { Segmentado } from '@/components/ui/Segmentado'
import { IconeCategoria } from '@/components/ui/IconeCategoria'
import { useToast } from '@/components/ui/Toast'
import { Gravacao } from './Gravacao'
import { contaSugerida, passaDoLimite, type UsoConta } from '@/lib/domain/recebimento'
import { IconeConta, milhar } from '@/components/recebimento/UsoConta'

export interface DadosLancar {
  categorias: Categoria[]
  cartoes: Cartao[]
  /** contas que recebem (CNPJ) com o uso deste mês */
  contas: UsoConta[]
}

export interface PresetLancar {
  natureza?: Natureza
  tipo?: TipoCompromisso
  cartao_id?: string
  /** já abre gravando */
  audio?: boolean
}

/**
 * "Lançar": o botão + da barra. Gasto ou entrada, uma vez / parcelado / todo
 * mês, no cartão ou não. Ou fala: grava o áudio, a IA entende e mostra para
 * conferir antes de salvar.
 */
export function Lancar({ aberto, preset, aoFechar, dados }: {
  aberto: boolean
  preset?: PresetLancar
  aoFechar: () => void
  dados: DadosLancar
}) {
  return (
    <Sheet aberto={aberto} aoFechar={aoFechar} alto>
      <Conteudo preset={preset} aoFechar={aoFechar} dados={dados} />
    </Sheet>
  )
}

type Modo = 'form' | 'gravar' | 'revisar'
const FORMAS_SAIDA: FormaPagamento[] = ['pix', 'dinheiro', 'debito', 'boleto', 'debito_automatico']
const FORMAS_ENTRADA: FormaPagamento[] = ['pix', 'transferencia', 'dinheiro']
const ATALHOS_PARCELAS = [2, 3, 4, 6, 10, 12, 24, 36, 48, 60]

function Conteudo({ preset, aoFechar, dados }: { preset?: PresetLancar; aoFechar: () => void; dados: DadosLancar }) {
  const router = useRouter()
  const toast = useToast()
  const hoje = hojeBrasil()
  const [salvando, start] = useTransition()
  const [modo, setModo] = useState<Modo>(preset?.audio ? 'gravar' : 'form')
  const [fila, setFila] = useState<NovoLancamento[]>([])
  const [resumoIA, setResumoIA] = useState<string | null>(null)

  // ---- formulário ----
  const [natureza, setNatureza] = useState<Natureza>(preset?.natureza ?? 'saida')
  const [tipo, setTipo] = useState<TipoCompromisso>(preset?.tipo ?? 'unica')
  const [cent, setCent] = useState(0)
  const [descricao, setDescricao] = useState('')
  const [num, setNum] = useState(3)
  const [modoValor, setModoValor] = useState<'total' | 'parcela'>('total')
  const [pagasAntes, setPagasAntes] = useState(0)
  const [forma, setForma] = useState<string>(preset?.cartao_id ? `k:${preset.cartao_id}` : 'pix')
  const [categoria, setCategoria] = useState<string | null>(null)
  const [data, setData] = useState<Iso>(hoje)
  const [pago, setPago] = useState(true)
  const [todasCats, setTodasCats] = useState(false)
  const [mais, setMais] = useState(false)
  const contas = dados.contas.filter((c) => !c.arquivada)
  const sugerida = contaSugerida(contas)
  const [conta, setConta] = useState<string | null>(sugerida?.id ?? contas[0]?.id ?? null)
  // "todo mês" que tem fim (financiamento, consórcio): vira parcelado
  const [temFim, setTemFim] = useState(false)
  const [vezes, setVezes] = useState(12)

  const cartao = forma.startsWith('k:') ? dados.cartoes.find((k) => k.id === forma.slice(2)) ?? null : null
  // "Todo mês" com fim = parcelado de N vezes (valor digitado é o de cada mês)
  const comFim = tipo === 'fixa' && temFim
  const tipoReal: TipoCompromisso = comFim ? 'parcelada' : tipo
  const numReal = comFim ? vezes : num
  const valorEhTotal = tipo === 'parcelada' && modoValor === 'total'
  const usoConta = natureza === 'entrada' ? contas.find((c) => c.id === conta) ?? null : null
  const cats = dados.categorias.filter((c) => c.natureza === natureza && !c.arquivada)
  const catEscolhida = cats.find((c) => c.id === categoria)
  const valor = cent / 100
  // passou do limite nesta conta: a próxima (na ordem) onde este valor cabe
  const alternativa = usoConta && valor > 0 && passaDoLimite(usoConta, valor) > 0
    ? contas.find((u) => u.id !== usoConta.id && u.limite_mensal && passaDoLimite(u, valor) === 0) ?? null
    : null

  const trocarNatureza = (n: Natureza) => {
    setNatureza(n)
    setCategoria(null)
    if (n === 'entrada') {
      setForma('pix')
      setTemFim(false)
      if (tipo === 'parcelada') setTipo('unica')
    }
  }

  const sim = useMemo(() => {
    if (!valor) return null
    return simularParcelas({
      tipo: tipoReal,
      valor: valorEhTotal ? null : valor,
      valorTotal: valorEhTotal ? valor : null,
      numParcelas: numReal,
      parcelasPagasAntes: pagasAntes,
      dataCompra: cartao || tipo === 'unica' ? data : hoje,
      primeiroVencimento: cartao || tipo === 'unica' ? null : data,
      cartao: cartao ? { dia_fechamento: cartao.dia_fechamento, dia_vencimento: cartao.dia_vencimento } : null,
      meses: 12,
    })
  }, [valor, tipoReal, valorEhTotal, numReal, pagasAntes, data, hoje, cartao, tipo])

  const montar = (): NovoLancamento => {
    const nome = descricao.trim() || catEscolhida?.nome || ''
    const parcelada = tipoReal === 'parcelada'
    return {
      natureza,
      tipo: tipoReal,
      descricao: nome,
      valor: valorEhTotal ? null : valor,
      valor_total: valorEhTotal ? valor : null,
      num_parcelas: parcelada ? numReal : null,
      parcelas_pagas_antes: tipo === 'parcelada' ? pagasAntes : 0,
      data_compra: cartao || tipo === 'unica' ? data : hoje,
      primeiro_vencimento: cartao || tipo === 'unica' ? null : data,
      categoria_id: categoria,
      cartao_id: cartao?.id ?? null,
      conta_recebimento_id: natureza === 'entrada' ? conta : null,
      forma_pagamento: cartao ? 'credito' : (forma as FormaPagamento),
      pago: !cartao && pago && (tipo === 'unica' ? data <= hoje : tipo === 'fixa' && data < hoje),
      origem: 'manual',
    }
  }

  const depoisDeSalvar = (texto: string) => {
    toast(texto)
    router.refresh()
    if (fila.length) setModo('revisar')
    else aoFechar()
  }

  const salvar = () => {
    if (!cent) return toast('Digite o valor', 'erro')
    const l = montar()
    if (!l.descricao) return toast('Escolha a categoria ou escreva o que foi', 'erro')
    const v = validarLancamento(l)
    if (!v.ok) return toast(v.erro, 'erro')
    start(async () => {
      const r = await criarLancamento(v.dados)
      if (!r.ok) return toast(r.erro, 'erro')
      depoisDeSalvar(natureza === 'entrada' ? 'Entrada salva' : cartao ? `Lançado no ${cartao.nome}` : 'Gasto salvo')
    })
  }

  const salvarFila = () => {
    start(async () => {
      const r = await criarLancamentos(fila)
      if (!r.ok) return toast(r.erro, 'erro')
      toast(fila.length === 1 ? 'Lançamento salvo' : `${fila.length} lançamentos salvos`)
      setFila([])
      router.refresh()
      aoFechar()
    })
  }

  /** Abre um item que a IA entendeu no formulário para corrigir. */
  const editarDaFila = (i: number) => {
    const l = fila[i]
    setFila(fila.filter((_, j) => j !== i))
    setNatureza(l.natureza)
    setTipo(l.tipo)
    const parcelada = l.tipo === 'parcelada'
    const v = parcelada && l.valor_total ? l.valor_total : l.valor ?? l.valor_total ?? 0
    setModoValor(parcelada && l.valor_total ? 'total' : 'parcela')
    setCent(Math.round(Number(v) * 100))
    setDescricao(l.descricao)
    setNum(l.num_parcelas ?? 3)
    setPagasAntes(l.parcelas_pagas_antes ?? 0)
    setForma(l.cartao_id ? `k:${l.cartao_id}` : l.forma_pagamento ?? 'pix')
    setCategoria(l.categoria_id ?? null)
    if (l.natureza === 'entrada' && l.conta_recebimento_id) setConta(l.conta_recebimento_id)
    setTemFim(false)
    setData(l.primeiro_vencimento ?? l.data_compra ?? hoje)
    setPago(l.pago ?? true)
    setModo('form')
  }

  if (modo === 'gravar') {
    return (
      <Gravacao
        aoCancelar={() => (preset?.audio ? aoFechar() : setModo('form'))}
        aoEntender={(lancamentos, resumo) => {
          // entrada sem conta dita: vai na conta sugerida (a próxima com folga)
          const padrao = sugerida?.id ?? (contas.length === 1 ? contas[0].id : null)
          setFila(lancamentos.map((l) => (l.natureza === 'entrada' && !l.conta_recebimento_id ? { ...l, conta_recebimento_id: padrao } : l)))
          setResumoIA(resumo)
          setModo('revisar')
        }}
      />
    )
  }

  if (modo === 'revisar') {
    return (
      <Revisao
        itens={fila}
        resumo={resumoIA}
        dados={dados}
        salvando={salvando}
        aoEditar={editarDaFila}
        aoRemover={(i) => setFila(fila.filter((_, j) => j !== i))}
        aoSalvar={salvarFila}
        aoRegravar={() => setModo('gravar')}
        aoFechar={aoFechar}
      />
    )
  }

  const formas = natureza === 'entrada' ? FORMAS_ENTRADA : FORMAS_SAIDA
  const catsVisiveis = todasCats ? cats : cats.slice(0, 8)
  const rotuloData = cartao ? 'Data da compra' : tipo === 'unica' ? (natureza === 'entrada' ? 'Recebe em' : 'Data') : (natureza === 'entrada' ? 'Primeiro recebimento' : 'Primeiro vencimento')

  return (
    <div className="flex min-h-full flex-col">
      <div className="flex items-center justify-between gap-3 pt-1">
        <Segmentado
          className="flex-1"
          opcoes={[{ valor: 'saida', rotulo: 'Gasto' }, { valor: 'entrada', rotulo: 'Entrada' }]}
          valor={natureza}
          aoMudar={trocarNatureza}
        />
        <button onClick={aoFechar} className="toque text-[16px] font-medium text-soft">Cancelar</button>
      </div>

      {/* valor */}
      <CampoValor cent={cent} aoMudar={setCent} natureza={natureza} />

      <input
        value={descricao}
        onChange={(e) => setDescricao(e.target.value)}
        placeholder={natureza === 'entrada' ? 'De onde veio? (ex.: Salário)' : 'O que foi? (ex.: Gasolina)'}
        maxLength={120}
        enterKeyHint="done"
        className="h-12 w-full rounded-[14px] bg-surface px-4 text-center text-[17px] font-medium outline-none placeholder:text-faint"
      />

      {/* tipo */}
      <div className="mt-4">
        <Segmentado
          opcoes={natureza === 'entrada'
            ? [{ valor: 'unica', rotulo: 'Uma vez' }, { valor: 'fixa', rotulo: 'Todo mês' }]
            : [{ valor: 'unica', rotulo: 'Uma vez' }, { valor: 'parcelada', rotulo: 'Parcelado' }, { valor: 'fixa', rotulo: 'Todo mês' }]}
          valor={tipo}
          aoMudar={setTipo}
        />
      </div>

      <AnimatePresence initial={false}>
        {tipo === 'parcelada' && (
          <m.div
            key="parcelas"
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ type: 'spring', damping: 32, stiffness: 320 }}
            className="overflow-hidden"
          >
            <div className="folha mt-3 p-4">
              <div className="flex items-center justify-between">
                <span className="text-[15px] font-semibold">Parcelas</span>
                <Passo valor={num} min={2} max={480} aoMudar={(n) => { setNum(n); if (pagasAntes >= n) setPagasAntes(n - 1) }} sufixo="x" />
              </div>
              <div className="sem-barra -mx-4 mt-3 flex gap-1.5 overflow-x-auto px-4">
                {ATALHOS_PARCELAS.map((n) => (
                  <button key={n} onClick={() => setNum(n)} className={`toque h-8 shrink-0 rounded-full px-3 text-[14px] font-semibold ${num === n ? 'bg-ink text-on-ink' : 'bg-chip text-soft'}`}>{n}x</button>
                ))}
              </div>
              <div className="mt-3.5">
                <Segmentado
                  opcoes={[{ valor: 'total', rotulo: 'Valor é o total' }, { valor: 'parcela', rotulo: 'Valor da parcela' }]}
                  valor={modoValor}
                  aoMudar={setModoValor}
                />
              </div>
              <button onClick={() => setMais(!mais)} className="toque mt-3 flex items-center gap-1 text-[14px] font-medium text-primary-ink">
                Já paguei algumas (financiamento) <ChevronDown size={15} className={`transition-transform ${mais ? 'rotate-180' : ''}`} />
              </button>
              {mais && (
                <div className="mt-2 flex items-center justify-between">
                  <span className="text-[15px] text-soft">Parcelas já pagas</span>
                  <Passo valor={pagasAntes} min={0} max={num - 1} aoMudar={setPagasAntes} />
                </div>
              )}
            </div>
          </m.div>
        )}
      </AnimatePresence>

      <AnimatePresence initial={false}>
        {tipo === 'fixa' && natureza === 'saida' && (
          <m.div
            key="fim"
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ type: 'spring', damping: 32, stiffness: 320 }}
            className="overflow-hidden"
          >
            <div className="folha mt-3 divide-y divide-line">
              <label className="flex min-h-[52px] items-center justify-between gap-3 px-4 py-2">
                <span>
                  <span className="block text-[16px]">Tem data pra acabar?</span>
                  <span className="block text-[13px] text-soft">financiamento, consórcio, prestação</span>
                </span>
                <Interruptor ligado={temFim} aoMudar={setTemFim} />
              </label>
              {temFim && (
                <>
                  <label className="flex h-[52px] items-center justify-between gap-3 px-4">
                    <span className="text-[16px]">Última parcela</span>
                    <input
                      type="month"
                      value={somarMeses(data, vezes - 1).slice(0, 7)}
                      min={data.slice(0, 7)}
                      onChange={(e) => {
                        if (!e.target.value) return
                        const n = mesesEntre(data, `${e.target.value}-01`) + 1
                        if (n >= 1 && n <= 480) setVezes(n)
                      }}
                      className="rounded-[9px] bg-chip px-2.5 py-1 text-[16px] font-medium text-fg outline-none"
                    />
                  </label>
                  <div className="flex h-[56px] items-center justify-between gap-3 px-4">
                    <span className="text-[16px]">Quantas vezes</span>
                    <Passo valor={vezes} min={1} max={480} aoMudar={setVezes} sufixo="x" />
                  </div>
                </>
              )}
            </div>
            {temFim && (
              <div className="sem-barra -mx-5 mt-2 flex gap-1.5 overflow-x-auto px-5">
                {[12, 24, 36, 48, 60, 72].map((n) => (
                  <button key={n} onClick={() => setVezes(n)} className={`toque h-8 shrink-0 rounded-full px-3 text-[14px] font-semibold ${vezes === n ? 'bg-ink text-on-ink' : 'bg-chip text-soft'}`}>{n}x</button>
                ))}
              </div>
            )}
          </m.div>
        )}
      </AnimatePresence>

      {/* forma de pagamento */}
      <p className="mb-2 mt-5 px-1 text-[13px] font-semibold uppercase tracking-wide text-faint">{natureza === 'entrada' ? 'Recebe como' : 'Pagou com'}</p>
      <div className="sem-barra -mx-5 flex gap-2 overflow-x-auto px-5 pb-1">
        {natureza === 'saida' && dados.cartoes.map((k) => {
          const on = forma === `k:${k.id}`
          return (
            <button
              key={k.id}
              onClick={() => setForma(`k:${k.id}`)}
              className={`toque flex h-11 shrink-0 items-center gap-2 rounded-[14px] pl-2 pr-3.5 text-[15px] font-semibold transition-colors ${on ? 'bg-ink text-on-ink' : 'bg-surface text-fg'}`}
            >
              <span className="h-[22px] w-[34px] rounded-[5px] shadow-[inset_0_0_0_1px_rgba(255,255,255,0.18)]" style={{ background: `linear-gradient(135deg, ${k.cor}, ${k.cor}cc)` }} />
              {k.nome}
            </button>
          )
        })}
        {formas.map((f) => {
          const on = forma === f
          return (
            <button key={f} onClick={() => setForma(f)} className={`toque h-11 shrink-0 rounded-[14px] px-4 text-[15px] font-semibold transition-colors ${on ? 'bg-ink text-on-ink' : 'bg-surface text-fg'}`}>
              {ROTULO_FORMA[f]}
            </button>
          )
        })}
      </div>

      {/* em qual conta/CNPJ caiu */}
      {natureza === 'entrada' && contas.length > 0 && (
        <>
          <p className="mb-2 mt-5 px-1 text-[13px] font-semibold uppercase tracking-wide text-faint">Caiu em qual conta</p>
          <div className="sem-barra -mx-5 flex gap-2 overflow-x-auto px-5 pb-1">
            {contas.map((u) => {
              const on = conta === u.id
              return (
                <button
                  key={u.id}
                  onClick={() => setConta(u.id)}
                  className={`toque flex h-[54px] shrink-0 items-center gap-2.5 rounded-[16px] pl-2 pr-3.5 text-left transition-colors ${on ? 'bg-ink text-on-ink' : 'bg-surface text-fg'} ${u.situacao === 'batido' && !on ? 'opacity-55' : ''}`}
                >
                  <IconeConta cor={u.cor} tamanho={36} />
                  <span>
                    <span className="block text-[15px] font-semibold leading-tight">{u.nome}</span>
                    <span className={`num block text-[12px] leading-tight ${on ? 'opacity-70' : 'text-soft'}`}>
                      {u.limite_mensal ? (u.situacao === 'batido' ? 'limite batido' : `${milhar(u.previsto)} de ${milhar(u.limite_mensal)}`) : u.banco ?? 'sem limite'}
                    </span>
                  </span>
                </button>
              )
            })}
          </div>
          {usoConta && valor > 0 && passaDoLimite(usoConta, valor) > 0 && (
            <div className="mt-2 flex items-center gap-3 rounded-[16px] bg-negative-soft px-4 py-3 text-negative">
              <p className="min-w-0 flex-1 text-[14px] font-medium leading-snug">
                Passa {reais(passaDoLimite(usoConta, valor))} do limite da {usoConta.nome} este mês.
              </p>
              {alternativa && (
                <button onClick={() => setConta(alternativa.id)} className="toque shrink-0 rounded-full bg-surface px-3 py-1.5 text-[14px] font-semibold text-fg">Usar {alternativa.nome}</button>
              )}
            </div>
          )}
        </>
      )}

      {/* categoria */}
      <p className="mb-2 mt-5 px-1 text-[13px] font-semibold uppercase tracking-wide text-faint">Categoria</p>
      <div className="grid grid-cols-4 gap-x-2 gap-y-3">
        {catsVisiveis.map((c) => {
          const on = categoria === c.id
          return (
            <button key={c.id} onClick={() => setCategoria(on ? null : c.id)} className="toque flex flex-col items-center gap-1.5">
              <span className="relative rounded-[16px] p-[3px] transition-shadow" style={{ boxShadow: on ? `0 0 0 2px ${c.cor}` : 'none' }}>
                <IconeCategoria icone={c.icone} cor={c.cor} tamanho={48} />
                {on && (
                  <m.span initial={{ scale: 0 }} animate={{ scale: 1 }} className="absolute -right-1 -top-1 grid size-5 place-items-center rounded-full text-white" style={{ background: c.cor ?? undefined }}>
                    <Check size={12} strokeWidth={3.4} />
                  </m.span>
                )}
              </span>
              <span className={`line-clamp-1 text-[12px] ${on ? 'font-semibold text-fg' : 'text-soft'}`}>{c.nome}</span>
            </button>
          )
        })}
      </div>
      {cats.length > 8 && (
        <button onClick={() => setTodasCats(!todasCats)} className="toque mx-auto mt-3 flex items-center gap-1 text-[14px] font-medium text-primary-ink">
          {todasCats ? 'Menos' : `Mais ${cats.length - 8}`} <ChevronDown size={15} className={`transition-transform ${todasCats ? 'rotate-180' : ''}`} />
        </button>
      )}

      {/* data */}
      <div className="folha mt-5 divide-y divide-line">
        <label className="flex h-[52px] items-center justify-between px-4">
          <span className="text-[16px]">{rotuloData}</span>
          <input
            type="date"
            value={data}
            onChange={(e) => e.target.value && setData(e.target.value)}
            className="rounded-[9px] bg-chip px-2.5 py-1 text-[16px] font-medium text-fg outline-none"
          />
        </label>
        {!cartao && (tipo === 'unica' ? data <= hoje : tipo === 'fixa' && data < hoje) && (
          <label className="flex h-[52px] items-center justify-between px-4">
            <span className="text-[16px]">
              {tipo === 'fixa'
                ? (natureza === 'entrada' ? `Já recebi a de ${dataCurta(data)}` : temFim && mesesEntre(data, hoje) > 0 ? 'Já paguei as que venceram' : `Já paguei a de ${dataCurta(data)}`)
                : natureza === 'entrada' ? 'Já recebi' : 'Já está pago'}
            </span>
            <Interruptor ligado={pago} aoMudar={setPago} />
          </label>
        )}
      </div>

      {/* prévia */}
      <Previa sim={sim} tipo={tipoReal} natureza={natureza} cartao={cartao} data={data} hoje={hoje} />

      {/* rodapé */}
      <div className="pb-seguro sticky bottom-0 -mx-5 mt-auto flex gap-3 bg-gradient-to-t from-bg from-70% to-transparent px-5 pt-6">
        <button
          onClick={() => setModo('gravar')}
          aria-label="Falar o lançamento"
          className="toque grid size-[54px] shrink-0 place-items-center rounded-[18px] bg-ink text-on-ink"
        >
          <Mic size={24} />
        </button>
        <button
          onClick={salvar}
          disabled={salvando}
          className="toque h-[54px] flex-1 rounded-[18px] bg-primary text-[17px] font-semibold text-on-primary shadow-[0_12px_28px_-12px_rgba(249,115,22,0.9)] disabled:opacity-60"
        >
          {salvando ? 'Salvando…' : cent ? `Salvar ${reais(valor)}` : 'Salvar'}
        </button>
      </div>
    </div>
  )
}

// ---------------------------------------------------------------------------------

/** Valor grande, digitado como no caixa eletrônico (os centavos entram primeiro). */
export function CampoValor({ cent, aoMudar, natureza }: { cent: number; aoMudar: (c: number) => void; natureza: Natureza }) {
  const texto = reais(cent / 100).replace('R$', '').trim()
  const [inteiro, centavos] = texto.split(',')
  return (
    <label className="relative my-5 block text-center">
      <span className={`num inline-flex items-baseline justify-center font-semibold tracking-tight transition-colors ${cent ? (natureza === 'entrada' ? 'text-positive' : 'text-fg') : 'text-faint'}`}>
        <span className="mr-1.5 text-[24px] opacity-60">R$</span>
        <m.span key={inteiro} initial={{ y: 6, opacity: 0.4 }} animate={{ y: 0, opacity: 1 }} className="text-[58px] leading-none">{inteiro}</m.span>
        <span className="text-[30px] opacity-70">,{centavos}</span>
      </span>
      <input
        inputMode="numeric"
        pattern="[0-9]*"
        aria-label="Valor"
        value={cent ? String(cent) : ''}
        onChange={(e) => {
          const d = e.target.value.replace(/\D/g, '').slice(0, 10)
          aoMudar(Math.min(Number(d || 0), 999_999_999))
        }}
        className="absolute inset-0 h-full w-full cursor-text opacity-0"
      />
      <span className="mt-1 block text-[13px] text-faint">toque para digitar</span>
    </label>
  )
}

function Passo({ valor, min, max, aoMudar, sufixo = '' }: { valor: number; min: number; max: number; aoMudar: (n: number) => void; sufixo?: string }) {
  return (
    <div className="flex items-center gap-1 rounded-full bg-chip p-1">
      <button onClick={() => aoMudar(Math.max(min, valor - 1))} disabled={valor <= min} className="toque grid size-8 place-items-center rounded-full bg-surface disabled:opacity-40" aria-label="Menos">
        <Minus size={16} strokeWidth={2.6} />
      </button>
      <span className="num min-w-12 text-center text-[17px] font-semibold">{valor}{sufixo}</span>
      <button onClick={() => aoMudar(Math.min(max, valor + 1))} disabled={valor >= max} className="toque grid size-8 place-items-center rounded-full bg-surface disabled:opacity-40" aria-label="Mais">
        <Plus size={16} strokeWidth={2.6} />
      </button>
    </div>
  )
}

export function Interruptor({ ligado, aoMudar }: { ligado: boolean; aoMudar: (v: boolean) => void }) {
  return (
    <button
      role="switch"
      aria-checked={ligado}
      onClick={(e) => { e.preventDefault(); aoMudar(!ligado) }}
      className={`relative h-[31px] w-[51px] shrink-0 rounded-full transition-colors duration-200 ${ligado ? 'bg-positive' : 'bg-line-strong'}`}
    >
      <m.span
        className="absolute top-[2px] size-[27px] rounded-full bg-white shadow-[0_3px_8px_rgba(0,0,0,0.15),0_1px_1px_rgba(0,0,0,0.16)]"
        animate={{ left: ligado ? 22 : 2 }}
        transition={{ type: 'spring', damping: 28, stiffness: 500 }}
      />
    </button>
  )
}

/** O que vai acontecer: parcelas, fatura, quando termina. */
function Previa({ sim, tipo, natureza, cartao, data, hoje }: {
  sim: ReturnType<typeof simularParcelas>
  tipo: TipoCompromisso
  natureza: Natureza
  cartao: Cartao | null
  data: Iso
  hoje: Iso
}) {
  if (!sim) return <div className="h-4" />
  let titulo: string
  let detalhe: string
  if (tipo === 'parcelada') {
    titulo = `${sim.parcelas.length === sim.parcelas[sim.parcelas.length - 1].numero ? sim.parcelas.length : `${sim.parcelas.length} de ${sim.parcelas[sim.parcelas.length - 1].numero}`}x de ${reais(sim.valorParcela)}`
    detalhe = `${sim.valorTotal ? `total ${reais(sim.valorTotal)} · ` : ''}termina em ${nomeMes(sim.terminaEm!, true)}`
  } else if (tipo === 'fixa') {
    titulo = `${reais(sim.valorParcela)} todo dia ${sim.diaVencimento}`
    detalhe = natureza === 'entrada' ? 'entra todo mês até você parar' : 'repete todo mês até você encerrar'
  } else {
    titulo = cartao ? `Entra na fatura de ${dataCurta(sim.primeiroVencimento)}` : data > hoje ? `Agendado para ${dataCurta(data)}` : natureza === 'entrada' ? 'Entrada de hoje' : 'Gasto do dia'
    detalhe = cartao ? `fecha dia ${cartao.dia_fechamento} · vence dia ${cartao.dia_vencimento}` : dataCurta(data)
  }
  const mostrar = tipo !== 'unica' ? sim.parcelas.slice(0, 6) : []
  const fatura = cartao && tipo !== 'unica' ? vencimentoFatura(cartao.dia_fechamento, cartao.dia_vencimento, data) : null

  return (
    <m.div layout className="mt-4 overflow-hidden rounded-[20px] bg-primary-soft p-4">
      <p className="num text-[19px] font-semibold tracking-tight text-fg">{titulo}</p>
      <p className="mt-0.5 text-[14px] text-soft">{detalhe}{fatura ? ` · 1ª na fatura de ${dataCurta(fatura)}` : ''}</p>
      {mostrar.length > 0 && (
        <div className="sem-barra -mx-4 mt-3 flex gap-1.5 overflow-x-auto px-4">
          {mostrar.map((p, i) => (
            <m.div
              key={`${p.numero}-${p.vencimento}`}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: i * 0.04 }}
              className="shrink-0 rounded-[12px] bg-surface px-2.5 py-1.5 text-center"
            >
              <p className="text-[11px] font-semibold uppercase text-faint">{nomeMes(p.vencimento, true)}</p>
              <p className="num text-[14px] font-semibold">{reais(p.valor).replace('R$ ', '')}</p>
            </m.div>
          ))}
          {sim.parcelas.length > 6 && <div className="grid shrink-0 place-items-center px-2 text-[13px] font-medium text-soft">+{sim.parcelas.length - 6}</div>}
        </div>
      )}
    </m.div>
  )
}

// ---------------------------------------------------------------------------------

function Revisao({ itens, resumo, dados, salvando, aoEditar, aoRemover, aoSalvar, aoRegravar, aoFechar }: {
  itens: NovoLancamento[]
  resumo: string | null
  dados: DadosLancar
  salvando: boolean
  aoEditar: (i: number) => void
  aoRemover: (i: number) => void
  aoSalvar: () => void
  aoRegravar: () => void
  aoFechar: () => void
}) {
  const total = itens.reduce((s, l) => s + Number(l.valor_total ?? l.valor ?? 0) * (l.natureza === 'entrada' ? 0 : 1), 0)
  return (
    <div className="flex min-h-full flex-col">
      <div className="flex items-center justify-between pt-1">
        <h2 className="text-[22px] font-bold tracking-tight">Confere pra mim</h2>
        <button onClick={aoFechar} className="toque text-[16px] font-medium text-soft">Cancelar</button>
      </div>
      {resumo && <p className="mt-1.5 text-[15px] text-soft">“{resumo}”</p>}

      <div className="mt-4 space-y-2.5">
        <AnimatePresence initial={false}>
          {itens.map((l, i) => {
            const cat = dados.categorias.find((c) => c.id === l.categoria_id)
            const k = dados.cartoes.find((c) => c.id === l.cartao_id)
            const cr = dados.contas.find((c) => c.id === l.conta_recebimento_id)
            const v = l.tipo === 'parcelada' && l.valor_total ? l.valor_total : l.valor ?? l.valor_total
            const linha = [
              l.tipo === 'parcelada' ? `${l.num_parcelas}x` : l.tipo === 'fixa' ? 'todo mês' : null,
              k ? `cartão ${k.nome}` : cr ? cr.nome : l.forma_pagamento ? ROTULO_FORMA[l.forma_pagamento] : null,
              l.data_compra ? dataCurta(l.data_compra) : null,
            ].filter(Boolean).join(' · ')
            return (
              <m.div
                key={`${l.descricao}-${i}`}
                layout
                initial={{ opacity: 0, y: 16, scale: 0.97 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, x: -60, height: 0, marginTop: 0 }}
                transition={{ type: 'spring', damping: 26, stiffness: 300, delay: i * 0.06 }}
                className="folha flex items-center gap-3 p-3.5"
              >
                <button onClick={() => aoEditar(i)} className="toque flex min-w-0 flex-1 items-center gap-3 text-left">
                  <IconeCategoria icone={cat?.icone} cor={cat?.cor} tamanho={42} />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[16px] font-semibold">{l.descricao}</span>
                    <span className="block truncate text-[13px] text-soft">{cat?.nome ?? 'Sem categoria'}{linha ? ` · ${linha}` : ''}</span>
                  </span>
                  <span className={`num text-[17px] font-semibold ${l.natureza === 'entrada' ? 'text-positive' : ''}`}>{l.natureza === 'entrada' ? '+' : ''}{reais(v)}</span>
                </button>
                <button onClick={() => aoRemover(i)} className="toque grid size-8 shrink-0 place-items-center rounded-full bg-chip text-soft" aria-label="Tirar">
                  <Trash2 size={15} />
                </button>
              </m.div>
            )
          })}
        </AnimatePresence>
        {!itens.length && <p className="py-10 text-center text-soft">Nada para salvar.</p>}
      </div>
      <p className="mt-3 text-center text-[13px] text-faint">Toque num item para corrigir.</p>

      <div className="pb-seguro sticky bottom-0 -mx-5 mt-auto flex gap-3 bg-gradient-to-t from-bg from-70% to-transparent px-5 pt-6">
        <button onClick={aoRegravar} aria-label="Gravar de novo" className="toque grid size-[54px] shrink-0 place-items-center rounded-[18px] bg-ink text-on-ink">
          <Mic size={24} />
        </button>
        <button
          onClick={aoSalvar}
          disabled={salvando || !itens.length}
          className="toque h-[54px] flex-1 rounded-[18px] bg-primary text-[17px] font-semibold text-on-primary disabled:opacity-60"
        >
          {salvando ? 'Salvando…' : itens.length > 1 ? `Salvar ${itens.length} · ${reais(total)}` : 'Salvar'}
        </button>
      </div>
    </div>
  )
}
