'use server'

import { acao, ErroDeUsuario, id, ok } from './comum'
import { validarLancamento } from '@/lib/domain/lancamento'
import { diaNoMes, hojeBrasil, isoValido, somarDias, somarMeses } from '@/lib/domain/datas'
import type { Compromisso } from '@/lib/types'

/** Novo gasto, conta fixa, compra parcelada, financiamento ou entrada. */
export async function criarLancamento(entrada: unknown) {
  return acao(async (sb) => {
    const v = validarLancamento(entrada)
    if (!v.ok) throw new ErroDeUsuario(v.erro)
    return ok(await sb.rpc('criar_compromisso', { p: v.dados as never })) as Compromisso
  })
}

/** Vários de uma vez (ex.: o que a IA entendeu de um áudio). Para no primeiro erro. */
export async function criarLancamentos(entradas: unknown) {
  return acao(async (sb) => {
    if (!Array.isArray(entradas) || entradas.length === 0) throw new ErroDeUsuario('Nada para lançar.')
    if (entradas.length > 20) throw new ErroDeUsuario('No máximo 20 de uma vez.')
    const validos = entradas.map((e, i) => {
      const v = validarLancamento(e)
      if (!v.ok) throw new ErroDeUsuario(`Item ${i + 1}: ${v.erro}`)
      return v.dados
    })
    const criados: Compromisso[] = []
    for (const d of validos) criados.push(ok(await sb.rpc('criar_compromisso', { p: d as never })) as Compromisso)
    return criados
  })
}

/**
 * Muda uma conta. Campos: descricao, categoria_id, forma_pagamento,
 * observacao, valor, dia_vencimento, num_parcelas. Valor e dia valem para as
 * parcelas em aberto a partir de "aPartir" (padrão: este mês).
 */
export async function alterarConta(compromissoId: string, campos: Record<string, unknown>, aPartir?: string) {
  return acao(async (sb) => {
    const permitidos = ['descricao', 'categoria_id', 'conta_recebimento_id', 'forma_pagamento', 'observacao', 'valor', 'dia_vencimento', 'num_parcelas']
    const p = Object.fromEntries(Object.entries(campos ?? {}).filter(([k]) => permitidos.includes(k)))
    if (!Object.keys(p).length) throw new ErroDeUsuario('Nada para mudar.')
    if (aPartir && !isoValido(aPartir)) throw new ErroDeUsuario('Data inválida.')
    return ok(await sb.rpc('alterar_compromisso', { p_compromisso: id(compromissoId), p: p as never, p_a_partir: aPartir })) as Compromisso
  })
}

/** Apaga a conta e todas as parcelas (pagas inclusive). */
export async function excluirConta(compromissoId: string) {
  return acao(async (sb) => {
    const r = await sb.from('compromissos').delete().eq('id', id(compromissoId)).select('id')
    if (!ok(r)?.length) throw new ErroDeUsuario('Conta não encontrada.')
    return null
  })
}

/** Paga tudo o que falta de uma compra/financiamento (antecipação). */
export async function quitarConta(compromissoId: string, data?: string) {
  return acao(async (sb) => {
    if (data && !isoValido(data)) throw new ErroDeUsuario('Data inválida.')
    return ok(await sb.rpc('quitar_compromisso', { p_compromisso: id(compromissoId), p_data: data }))
  })
}

/** Conta fixa: para de cobrar a partir do mês de "aPartir" (padrão: mês que vem). */
export async function encerrarConta(compromissoId: string, aPartir?: string) {
  return acao(async (sb) => {
    if (aPartir && !isoValido(aPartir)) throw new ErroDeUsuario('Data inválida.')
    return ok(await sb.rpc('encerrar_fixa', { p_compromisso: id(compromissoId), p_a_partir: aPartir })) as Compromisso
  })
}

export async function reativarConta(compromissoId: string) {
  return acao(async (sb) => ok(await sb.rpc('reativar_fixa', { p_compromisso: id(compromissoId) })) as Compromisso)
}

/**
 * Conta "todo mês" que tem fim (financiamento, consórcio): vira parcelada
 * com `total` parcelas contadas desde a primeira.
 */
export async function definirFim(compromissoId: string, total: number) {
  return acao(async (sb) => {
    const n = Number(total)
    if (!Number.isInteger(n) || n < 1 || n > 480) throw new ErroDeUsuario('De 1 a 480 vezes.')
    return ok(await sb.rpc('fixa_para_parcelada', { p_compromisso: id(compromissoId), p_total: n })) as Compromisso
  })
}

/** Lança um valor direto numa fatura do cartão (o que já estava no cartão antes do app). */
export async function lancarValorFatura(dados: { cartao_id: string; vencimento: string; valor: number; descricao?: string }) {
  return acao(async (sb) => {
    const valor = Number(dados.valor)
    if (!Number.isFinite(valor) || valor <= 0 || valor > 10_000_000) throw new ErroDeUsuario('Digite o valor da fatura.')
    if (!isoValido(dados.vencimento)) throw new ErroDeUsuario('Fatura inválida.')
    const k = ok(await sb.from('cartoes').select('nome, dia_fechamento, dia_vencimento').eq('id', id(dados.cartao_id)).maybeSingle())
    if (!k) throw new ErroDeUsuario('Cartão não encontrado.')
    // tem que ser um dia de vencimento deste cartão
    if (dados.vencimento !== diaNoMes(dados.vencimento, k.dia_vencimento)) throw new ErroDeUsuario('Fatura inválida.')
    // a "compra" fica no dia anterior ao fechamento da fatura (ou hoje, se a fatura ainda está aberta)
    const fechamento = k.dia_vencimento > k.dia_fechamento
      ? diaNoMes(dados.vencimento, k.dia_fechamento)
      : diaNoMes(somarMeses(dados.vencimento, -1), k.dia_fechamento)
    const hoje = hojeBrasil()
    const dataCompra = fechamento > hoje ? hoje : somarDias(fechamento, -1)
    const descricao = String(dados.descricao ?? '').trim().replace(/\s+/g, ' ').slice(0, 120) || 'Valor da fatura'
    return ok(await sb.rpc('criar_compromisso', { p: {
      natureza: 'saida', tipo: 'unica', descricao, valor, cartao_id: dados.cartao_id,
      data_compra: dataCompra, primeiro_vencimento: dados.vencimento, origem: 'manual',
    } as never })) as Compromisso
  })
}
