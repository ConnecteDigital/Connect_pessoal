/**
 * IA (Gemini) que ouve o áudio ("gastei 80 de gasolina", "comprei uma
 * geladeira de 2.400 em 10x no Nubank") e SUGERE os lançamentos. A pessoa
 * confere na tela e salva. Aqui fica o que é puro (prompt, esquema e a
 * conversão da resposta), para dar para testar sem chamar o Google.
 */
import { diaDaSemana, isoValido, type Iso } from './datas'
import { lerValor } from './dinheiro'
import { FORMAS_PAGAMENTO, type FormaPagamento, type NovoLancamento } from './lancamento'

export const LIMITE_TEXTO_IA = 4000
export const LIMITE_AUDIO_BYTES = 4 * 1024 * 1024
export const MAX_LANCAMENTOS_IA = 10

export interface CategoriaIA { id: string; nome: string; natureza: 'saida' | 'entrada' }
export interface CartaoIA { id: string; nome: string }

const s = (description: string) => ({ type: 'string', description })
const n = (description: string) => ({ type: 'number', description })
const i = (description: string) => ({ type: 'integer', description })

export const ESQUEMA_IA = {
  type: 'object',
  properties: {
    lancamentos: {
      type: 'array',
      description: 'Um item para cada gasto, conta ou entrada citado. Vazio se não entendeu nenhum.',
      items: {
        type: 'object',
        properties: {
          descricao: s('O que é, curto e com letra maiúscula. Ex.: "Gasolina", "Geladeira", "Conta de luz", "Salário".'),
          natureza: { type: 'string', enum: ['saida', 'entrada'], description: 'saida = gasto/conta; entrada = dinheiro que recebeu.' },
          tipo: {
            type: 'string', enum: ['unica', 'parcelada', 'fixa'],
            description: 'unica = um gasto só (à vista ou uma conta avulsa); parcelada = dividido em parcelas ou financiamento; fixa = conta que se repete todo mês sem fim (aluguel, luz, internet, salário).',
          },
          valor: n('Valor de UMA parcela (parcelada), do mês (fixa) ou do gasto (unica). Só se foi dito.'),
          valor_total: n('Valor total da compra parcelada, se foi dito o total em vez da parcela.'),
          num_parcelas: i('Quantidade total de parcelas (parcelada).'),
          parcelas_pagas_antes: i('Financiamento já em andamento: quantas parcelas já foram pagas.'),
          data_compra: s('Data do gasto, AAAA-MM-DD. "hoje" = data de hoje; "ontem" = ontem.'),
          dia_vencimento: i('Dia do mês em que vence (1 a 31), se foi dito.'),
          categoria: s('Uma das categorias da lista, escrita igual.'),
          cartao: s('Nome do cartão de crédito da lista, se a compra foi no cartão.'),
          conta: s('Entrada: nome da conta/empresa da lista onde o dinheiro caiu, se foi dito.'),
          forma_pagamento: { type: 'string', enum: [...FORMAS_PAGAMENTO], description: 'Como pagou, se foi dito.' },
          pago: { type: 'boolean', description: 'true se o gasto único já foi pago (ex.: "gastei", "paguei").' },
          observacao: s('Detalhe útil que não coube nos outros campos.'),
        },
        required: ['descricao', 'natureza', 'tipo'],
      },
    },
    resumo: s('Uma frase curta do que entendeu, para mostrar à pessoa.'),
  },
  required: ['lancamentos'],
}

export function instrucaoIA(hoje: Iso, categorias: CategoriaIA[], cartoes: CartaoIA[], contas: CartaoIA[] = []): string {
  const saidas = categorias.filter((c) => c.natureza === 'saida').map((c) => c.nome)
  const entradas = categorias.filter((c) => c.natureza === 'entrada').map((c) => c.nome)
  return [
    'Você ajuda uma pessoa a lançar as finanças pessoais num app, em português do Brasil.',
    'Ela vai falar (áudio) ou escrever um ou mais gastos, contas ou entradas. Transforme em lançamentos.',
    `Hoje é ${hoje} (${diaDaSemana(hoje)}).`,
    `Categorias de gasto: ${saidas.join(', ')}.`,
    `Categorias de entrada: ${entradas.join(', ')}.`,
    cartoes.length ? `Cartões de crédito dela: ${cartoes.map((c) => c.nome).join(', ')}.` : 'Ela não tem cartão cadastrado.',
    ...(contas.length ? [`Contas/empresas onde ela recebe: ${contas.map((c) => c.nome).join(', ')}. Se disser em qual caiu a entrada ("caiu na conta da X", "pix no CNPJ da X"), preencha conta.`] : []),
    'Regras:',
    '- Use SÓ o que foi dito. Não invente valor, data nem parcela.',
    '- "em 10x", "parcelei em 10", "financiamento de 48 meses" = parcelada. Diga se o valor falado é da parcela (valor) ou o total (valor_total). "10x de 240" = valor 240; "2.400 em 10x" = valor_total 2400.',
    '- Aluguel, luz, água, internet, salário, mensalidade, assinatura = fixa (todo mês), a não ser que ela diga que é só uma vez.',
    '- "gastei", "paguei", "comprei" à vista = unica com pago true.',
    '- Valores falados por extenso viram número: "mil e quinhentos" = 1500, "oitenta reais" = 80.',
    '- Se citou um cartão da lista (ou "no cartão" e ela só tem um), preencha cartao e forma_pagamento "credito".',
    '- Escolha a categoria mais próxima da lista; na dúvida, "Outros gastos" ou "Outras entradas".',
    '- Datas relativas ("ontem", "sexta passada") viram AAAA-MM-DD a partir de hoje.',
  ].join('\n')
}

/** Lê o texto JSON da resposta da Interactions API. */
export function textoDaResposta(json: unknown): { ok: true; dados: unknown } | { ok: false; erro: string } {
  type Parte = { type?: string; text?: string }
  const j = json as { status?: string; output_text?: string; steps?: { type?: string; content?: Parte[] }[] }
  if (j?.status && j.status !== 'completed') return { ok: false, erro: 'A IA não terminou de responder. Tente de novo.' }
  const bruto = (typeof j?.output_text === 'string' ? j.output_text : (j?.steps ?? [])
    .filter((st) => st.type === 'model_output')
    .flatMap((st) => st.content ?? [])
    .filter((c) => c.type === 'text' && typeof c.text === 'string')
    .map((c) => c.text)
    .join('')).trim()
  if (!bruto) return { ok: false, erro: 'A IA não respondeu nada. Tente de novo.' }
  try {
    const dados = JSON.parse(bruto.replace(/^```(?:json)?\s*/i, '').replace(/```$/, ''))
    if (!dados || typeof dados !== 'object' || Array.isArray(dados)) throw new Error('formato')
    return { ok: true, dados }
  } catch {
    return { ok: false, erro: 'A IA respondeu num formato estranho. Tente de novo.' }
  }
}

const normaliza = (t: string) => t.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim()

function acharPorNome<T extends { nome: string }>(lista: T[], nome: unknown): T | null {
  if (typeof nome !== 'string' || !nome.trim()) return null
  const alvo = normaliza(nome)
  return lista.find((x) => normaliza(x.nome) === alvo)
    ?? lista.find((x) => normaliza(x.nome).includes(alvo) || alvo.includes(normaliza(x.nome)))
    ?? null
}

const inteiroOuNull = (v: unknown) => (typeof v === 'number' && Number.isInteger(v) ? v : null)

/** Sugestão da IA → lançamentos prontos para a tela conferir (ids no lugar dos nomes). */
export function sugestoesDaIA(
  dados: unknown,
  ctx: { hoje: Iso; categorias: CategoriaIA[]; cartoes: CartaoIA[]; contas?: CartaoIA[] },
): { lancamentos: NovoLancamento[]; resumo: string | null } {
  const d = (dados ?? {}) as { lancamentos?: unknown; resumo?: unknown }
  const itens = Array.isArray(d.lancamentos) ? d.lancamentos.slice(0, MAX_LANCAMENTOS_IA) : []
  const lancamentos: NovoLancamento[] = []

  for (const bruto of itens) {
    if (!bruto || typeof bruto !== 'object') continue
    const x = bruto as Record<string, unknown>
    const descricao = typeof x.descricao === 'string' ? x.descricao.trim().slice(0, 120) : ''
    if (!descricao) continue
    const natureza = x.natureza === 'entrada' ? 'entrada' : 'saida'
    const tipo = (['unica', 'parcelada', 'fixa'] as const).find((t) => t === x.tipo) ?? 'unica'

    const cats = ctx.categorias.filter((c) => c.natureza === natureza)
    const categoria = acharPorNome(cats, x.categoria)
      ?? cats.find((c) => /^outr/i.test(c.nome))
      ?? null
    const cartao = natureza === 'saida' ? acharPorNome(ctx.cartoes, x.cartao) : null
    const conta = natureza === 'entrada' ? acharPorNome(ctx.contas ?? [], x.conta) : null
    const forma = FORMAS_PAGAMENTO.find((f) => f === x.forma_pagamento) ?? null
    const dia = inteiroOuNull(x.dia_vencimento)
    let numParcelas = inteiroOuNull(x.num_parcelas)
    const tipoFinal = tipo === 'parcelada' && (!numParcelas || numParcelas < 2) ? 'unica' : tipo
    if (tipoFinal !== 'parcelada') numParcelas = null
    const pagas = inteiroOuNull(x.parcelas_pagas_antes)

    lancamentos.push({
      natureza,
      tipo: tipoFinal,
      descricao: descricao.charAt(0).toUpperCase() + descricao.slice(1),
      valor: lerValor(x.valor),
      valor_total: tipoFinal === 'fixa' ? null : lerValor(x.valor_total),
      num_parcelas: numParcelas,
      parcelas_pagas_antes: tipoFinal === 'parcelada' && pagas != null && numParcelas != null && pagas < numParcelas ? Math.max(0, pagas) : 0,
      data_compra: isoValido(x.data_compra) ? x.data_compra : ctx.hoje,
      dia_vencimento: dia != null && dia >= 1 && dia <= 31 ? dia : null,
      categoria_id: categoria?.id ?? null,
      cartao_id: cartao?.id ?? null,
      conta_recebimento_id: conta?.id ?? null,
      forma_pagamento: cartao ? 'credito' : (forma as FormaPagamento | null),
      observacao: typeof x.observacao === 'string' ? x.observacao.trim().slice(0, 500) || null : null,
      pago: tipoFinal === 'unica' && x.pago === true && !cartao,
      origem: 'ia',
    })
  }
  return { lancamentos, resumo: typeof d.resumo === 'string' ? d.resumo.trim().slice(0, 300) || null : null }
}
