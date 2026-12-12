'use server'

import { acao, ErroDeUsuario, id, ok } from './comum'
import { isoValido } from '@/lib/domain/datas'
import { lerValor } from '@/lib/domain/dinheiro'
import type { Parcela } from '@/lib/types'

/** Marca como paga (data e valor reais opcionais: conta de luz que veio diferente). */
export async function pagarParcela(parcelaId: string, opcoes: { data?: string; valor?: number | string } = {}) {
  return acao(async (sb) => {
    if (opcoes.data && !isoValido(opcoes.data)) throw new ErroDeUsuario('Data inválida.')
    const valor = opcoes.valor == null || opcoes.valor === '' ? undefined : lerValor(opcoes.valor)
    if (valor === null || (valor != null && valor < 0)) throw new ErroDeUsuario('Valor inválido.')
    return ok(await sb.rpc('pagar_parcela', { p_parcela: id(parcelaId), p_data: opcoes.data, p_valor: valor })) as Parcela
  })
}

export async function desfazerPagamento(parcelaId: string) {
  return acao(async (sb) => ok(await sb.rpc('desfazer_pagamento', { p_parcela: id(parcelaId) })) as Parcela)
}

/**
 * Paga várias de uma vez (tela de atrasadas). noVencimento: cada uma paga no
 * dia em que venceu (já estavam pagas, só não tinham sido marcadas); senão, hoje.
 */
export async function pagarParcelas(ids: string[], noVencimento = false) {
  return acao(async (sb) => {
    if (!Array.isArray(ids) || !ids.length || ids.length > 300) throw new ErroDeUsuario('Nada para pagar.')
    return ok(await sb.rpc('pagar_parcelas', { p_ids: ids.map(id), p_no_vencimento: Boolean(noVencimento) }))
  })
}

/** Paga a fatura inteira do cartão daquele vencimento. */
export async function pagarFatura(cartaoId: string, vencimento: string, data?: string) {
  return acao(async (sb) => {
    if (!isoValido(vencimento) || (data && !isoValido(data))) throw new ErroDeUsuario('Data inválida.')
    return ok(await sb.rpc('pagar_fatura', { p_cartao: id(cartaoId), p_vencimento: vencimento, p_data: data }))
  })
}

/** Muda só esta parcela (ex.: a conta de luz deste mês veio mais cara, ou mudou a data). */
export async function ajustarParcela(parcelaId: string, campos: { valor?: number | string; vencimento?: string; observacao?: string | null }) {
  return acao(async (sb) => {
    const p: { valor?: number; vencimento?: string; observacao?: string | null } = {}
    if (campos.valor != null && campos.valor !== '') {
      const v = lerValor(campos.valor)
      if (v == null || v < 0) throw new ErroDeUsuario('Valor inválido.')
      p.valor = v
    }
    if (campos.vencimento) {
      if (!isoValido(campos.vencimento)) throw new ErroDeUsuario('Data inválida.')
      p.vencimento = campos.vencimento
    }
    if (campos.observacao !== undefined) p.observacao = campos.observacao?.trim().slice(0, 500) || null
    if (!Object.keys(p).length) throw new ErroDeUsuario('Nada para mudar.')
    const r = ok(await sb.from('parcelas').update(p).eq('id', id(parcelaId)).select().maybeSingle())
    if (!r) throw new ErroDeUsuario('Parcela não encontrada.')
    return r as Parcela
  })
}

/** Tira uma parcela só (ex.: "este mês não teve"). A conta continua. */
export async function excluirParcela(parcelaId: string) {
  return acao(async (sb) => {
    const r = ok(await sb.from('parcelas').delete().eq('id', id(parcelaId)).is('pago_em', null).select('id'))
    if (!r?.length) throw new ErroDeUsuario('Só dá para tirar parcela que ainda não foi paga.')
    return null
  })
}
