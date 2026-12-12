/**
 * Lançamento novo (o que a tela, ou a IA, manda para o servidor) e a
 * validação antes de chamar criar_compromisso no banco.
 */
import { isoValido, type Iso } from './datas'
import { lerValor } from './dinheiro'
import type { Natureza, TipoCompromisso } from './parcelas'

export const FORMAS_PAGAMENTO = ['pix', 'dinheiro', 'debito', 'credito', 'boleto', 'transferencia', 'debito_automatico', 'outro'] as const
export type FormaPagamento = (typeof FORMAS_PAGAMENTO)[number]

export const ROTULO_FORMA: Record<FormaPagamento, string> = {
  pix: 'Pix', dinheiro: 'Dinheiro', debito: 'Débito', credito: 'Crédito', boleto: 'Boleto',
  transferencia: 'Transferência', debito_automatico: 'Débito automático', outro: 'Outro',
}

export const ROTULO_TIPO: Record<TipoCompromisso, string> = {
  unica: 'Gasto único', parcelada: 'Parcelado', fixa: 'Conta fixa (todo mês)',
}

export interface NovoLancamento {
  natureza: Natureza
  tipo: TipoCompromisso
  descricao: string
  /** valor da parcela / do gasto / do mês */
  valor?: number | null
  valor_total?: number | null
  num_parcelas?: number | null
  parcelas_pagas_antes?: number | null
  data_compra?: Iso | null
  primeiro_vencimento?: Iso | null
  dia_vencimento?: number | null
  categoria_id?: string | null
  cartao_id?: string | null
  /** entrada: em qual conta/CNPJ caiu */
  conta_recebimento_id?: string | null
  forma_pagamento?: FormaPagamento | null
  observacao?: string | null
  /** único: já pago na data. Todo mês: as que já venceram (até hoje) ficam pagas */
  pago?: boolean
  origem?: 'manual' | 'ia'
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const VALOR_MAX = 10_000_000

type Resultado = { ok: true; dados: NovoLancamento } | { ok: false; erro: string }

const inteiro = (v: unknown): number | null => {
  if (v == null || v === '') return null
  const n = typeof v === 'number' ? v : Number(String(v).trim())
  return Number.isInteger(n) ? n : NaN
}

/** Confere e limpa o que veio da tela. Mensagens prontas para mostrar. */
export function validarLancamento(entrada: unknown): Resultado {
  if (!entrada || typeof entrada !== 'object') return { ok: false, erro: 'Lançamento vazio.' }
  const e = entrada as Record<string, unknown>

  const natureza = e.natureza === 'entrada' ? 'entrada' : 'saida'
  const tipo = (['unica', 'parcelada', 'fixa'] as const).find((t) => t === e.tipo) ?? 'unica'
  const descricao = typeof e.descricao === 'string' ? e.descricao.trim().replace(/\s+/g, ' ') : ''
  if (!descricao) return { ok: false, erro: 'Diga o que é (ex.: Conta de luz).' }
  if (descricao.length > 120) return { ok: false, erro: 'Descrição muito longa (até 120 letras).' }

  const valor = e.valor == null || e.valor === '' ? null : lerValor(e.valor)
  const valorTotal = e.valor_total == null || e.valor_total === '' ? null : lerValor(e.valor_total)
  if (Number.isNaN(valor) || (e.valor != null && e.valor !== '' && valor == null)) return { ok: false, erro: 'Valor inválido.' }
  if (e.valor_total != null && e.valor_total !== '' && valorTotal == null) return { ok: false, erro: 'Valor total inválido.' }
  for (const v of [valor, valorTotal]) {
    if (v != null && (v <= 0 || v > VALOR_MAX)) return { ok: false, erro: 'O valor precisa ser maior que zero.' }
  }
  if (valor == null && valorTotal == null) return { ok: false, erro: 'Informe o valor.' }
  if (tipo === 'fixa' && valor == null) return { ok: false, erro: 'Informe o valor do mês.' }

  const numParcelas = inteiro(e.num_parcelas)
  const pagasAntes = inteiro(e.parcelas_pagas_antes) ?? 0
  if (tipo === 'parcelada') {
    if (numParcelas == null || Number.isNaN(numParcelas) || numParcelas < 1 || numParcelas > 480) {
      return { ok: false, erro: 'Em quantas parcelas? (de 1 a 480)' }
    }
    if (Number.isNaN(pagasAntes) || pagasAntes < 0 || pagasAntes >= numParcelas) {
      return { ok: false, erro: 'Parcelas já pagas precisa ser menor que o total.' }
    }
  }

  const dia = inteiro(e.dia_vencimento)
  if (dia != null && (Number.isNaN(dia) || dia < 1 || dia > 31)) return { ok: false, erro: 'Dia de vencimento vai de 1 a 31.' }

  for (const campo of ['data_compra', 'primeiro_vencimento'] as const) {
    if (e[campo] != null && e[campo] !== '' && !isoValido(e[campo])) return { ok: false, erro: 'Data inválida.' }
  }
  for (const campo of ['categoria_id', 'cartao_id'] as const) {
    if (e[campo] != null && e[campo] !== '' && !(typeof e[campo] === 'string' && UUID.test(e[campo] as string))) {
      return { ok: false, erro: 'Categoria ou cartão inválido.' }
    }
  }
  const cartao = (e.cartao_id as string) || null
  if (cartao && natureza === 'entrada') return { ok: false, erro: 'Entrada não vai no cartão.' }
  const conta = (e.conta_recebimento_id as string) || null
  if (conta && !UUID.test(conta)) return { ok: false, erro: 'Conta inválida.' }

  const forma = FORMAS_PAGAMENTO.find((f) => f === e.forma_pagamento) ?? null
  const obs = typeof e.observacao === 'string' ? e.observacao.trim().slice(0, 500) || null : null

  return {
    ok: true,
    dados: {
      natureza,
      tipo,
      descricao,
      valor,
      valor_total: tipo === 'fixa' ? null : valorTotal,
      num_parcelas: tipo === 'parcelada' ? numParcelas : null,
      parcelas_pagas_antes: tipo === 'parcelada' ? pagasAntes : 0,
      data_compra: (e.data_compra as Iso) || null,
      primeiro_vencimento: (e.primeiro_vencimento as Iso) || null,
      dia_vencimento: dia,
      categoria_id: (e.categoria_id as string) || null,
      cartao_id: cartao,
      conta_recebimento_id: natureza === 'entrada' ? conta : null,
      forma_pagamento: cartao ? 'credito' : forma,
      observacao: obs,
      pago: e.pago === true && !cartao,
      origem: e.origem === 'ia' ? 'ia' : 'manual',
    },
  }
}
