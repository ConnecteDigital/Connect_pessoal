'use server'

import { acao, ErroDeUsuario, id, ok } from './comum'
import type { Json } from '@/lib/database.types'

const texto = (v: unknown, max: number) => (typeof v === 'string' ? v.trim().replace(/\s+/g, ' ').slice(0, max) : '')
const dia = (v: unknown) => {
  const n = Number(v)
  if (!Number.isInteger(n) || n < 1 || n > 31) throw new ErroDeUsuario('Dia vai de 1 a 31.')
  return n
}
const cor = (v: unknown) => (typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v) ? v : undefined)

// ---------- cartões -----------------------------------------------------------

export async function salvarCartao(dados: { id?: string; nome: string; dia_fechamento: number; dia_vencimento: number; final?: string; limite?: number | null; cor?: string }) {
  return acao(async (sb) => {
    const nome = texto(dados.nome, 40)
    if (!nome) throw new ErroDeUsuario('Dê um nome ao cartão (ex.: Nubank).')
    const final = texto(dados.final, 4) || null
    if (final && !/^\d{4}$/.test(final)) throw new ErroDeUsuario('Final do cartão: 4 números.')
    const limite = dados.limite == null ? null : Number(dados.limite)
    if (limite != null && (!Number.isFinite(limite) || limite < 0)) throw new ErroDeUsuario('Limite inválido.')
    const linha = { nome, final, limite, dia_fechamento: dia(dados.dia_fechamento), dia_vencimento: dia(dados.dia_vencimento), cor: cor(dados.cor) }
    // mudar os dias não mexe nas parcelas já lançadas (só nas próximas compras)
    if (dados.id) return ok(await sb.from('cartoes').update(linha).eq('id', id(dados.id)).select().single())
    return ok(await sb.from('cartoes').insert(linha).select().single())
  })
}

export async function arquivarCartao(cartaoId: string, arquivado = true) {
  return acao(async (sb) => ok(await sb.from('cartoes').update({ arquivado }).eq('id', id(cartaoId)).select().single()))
}

// ---------- categorias ---------------------------------------------------------

export async function salvarCategoria(dados: { id?: string; nome: string; natureza?: 'saida' | 'entrada'; icone?: string; cor?: string }) {
  return acao(async (sb) => {
    const nome = texto(dados.nome, 40)
    if (!nome) throw new ErroDeUsuario('Dê um nome à categoria.')
    const icone = typeof dados.icone === 'string' && /^[a-z0-9-]{1,40}$/.test(dados.icone) ? dados.icone : undefined
    if (dados.id) return ok(await sb.from('categorias').update({ nome, icone, cor: cor(dados.cor) }).eq('id', id(dados.id)).select().single())
    return ok(await sb.from('categorias').insert({ nome, natureza: dados.natureza === 'entrada' ? 'entrada' : 'saida', icone, cor: cor(dados.cor) }).select().single())
  })
}

export async function arquivarCategoria(categoriaId: string, arquivada = true) {
  return acao(async (sb) => ok(await sb.from('categorias').update({ arquivada }).eq('id', id(categoriaId)).select().single()))
}

// ---------- contas que recebem (CNPJ) -------------------------------------------------

export async function salvarContaRecebimento(dados: { id?: string; nome: string; banco?: string; documento?: string; limite_mensal?: number | null; cor?: string; ordem?: number }) {
  return acao(async (sb) => {
    const nome = texto(dados.nome, 40)
    if (!nome) throw new ErroDeUsuario('Dê um nome (ex.: Eletromark · Inter).')
    const documento = String(dados.documento ?? '').replace(/\D/g, '') || null
    if (documento && documento.length !== 14 && documento.length !== 11) throw new ErroDeUsuario('CNPJ tem 14 números (CPF, 11).')
    const limite = dados.limite_mensal == null ? null : Number(dados.limite_mensal)
    if (limite != null && (!Number.isFinite(limite) || limite <= 0 || limite > 100_000_000)) throw new ErroDeUsuario('Limite inválido.')
    const linha = { nome, banco: texto(dados.banco, 30) || null, documento, limite_mensal: limite, cor: cor(dados.cor) }
    if (dados.id) return ok(await sb.from('contas_recebimento').update(linha).eq('id', id(dados.id)).select().single())
    // nova vai para o fim da fila
    const ultima = ok(await sb.from('contas_recebimento').select('ordem').order('ordem', { ascending: false }).limit(1))
    const ordem = (ultima?.[0]?.ordem ?? 0) + 1
    return ok(await sb.from('contas_recebimento').insert({ ...linha, ordem }).select().single())
  })
}

export async function arquivarContaRecebimento(contaId: string, arquivada = true) {
  return acao(async (sb) => ok(await sb.from('contas_recebimento').update({ arquivada }).eq('id', id(contaId)).select().single()))
}

/** Muda a ordem (a de cima é a primeira a receber). */
export async function ordenarContasRecebimento(ids: string[]) {
  return acao(async (sb) => {
    if (!Array.isArray(ids) || ids.length > 30) throw new ErroDeUsuario('Lista inválida.')
    for (const [i, c] of ids.entries()) ok(await sb.from('contas_recebimento').update({ ordem: i + 1 }).eq('id', id(c)))
    return null
  })
}

// ---------- perfil ----------------------------------------------------------------

export async function salvarPerfil(dados: { nome?: string; apelido?: string | null; avisos_ativos?: boolean; avisar_dias_antes?: number; whatsapp?: string | null }) {
  return acao(async (sb, sessao) => {
    const p: { nome?: string; avisos_ativos?: boolean; avisar_dias_antes?: number; whatsapp?: string | null; config?: NonNullable<Json> } = {}
    if (dados.apelido !== undefined) {
      // nome da conta na troca de contas ("Pessoal", "Família")
      const atual = (sessao.perfil.config && typeof sessao.perfil.config === 'object' && !Array.isArray(sessao.perfil.config)) ? sessao.perfil.config : {}
      p.config = { ...atual, apelido: texto(dados.apelido ?? '', 24) || null }
    }
    if (dados.nome !== undefined) {
      p.nome = texto(dados.nome, 60)
      if (!p.nome) throw new ErroDeUsuario('Informe seu nome.')
    }
    if (dados.avisos_ativos !== undefined) p.avisos_ativos = Boolean(dados.avisos_ativos)
    if (dados.avisar_dias_antes !== undefined) {
      const n = Number(dados.avisar_dias_antes)
      if (!Number.isInteger(n) || n < 0 || n > 7) throw new ErroDeUsuario('Avisar de 0 a 7 dias antes.')
      p.avisar_dias_antes = n
    }
    if (dados.whatsapp !== undefined) {
      const w = (dados.whatsapp ?? '').replace(/\D/g, '')
      if (w && (w.length < 10 || w.length > 13)) throw new ErroDeUsuario('WhatsApp com DDD (ex.: 21 99999-0000).')
      p.whatsapp = w || null
    }
    return ok(await sb.from('perfis').update(p).eq('id', sessao.userId).select().single())
  })
}

// ---------- notificações (Web Push) ------------------------------------------------

export async function inscreverAvisos(inscricao: { endpoint: string; keys: { p256dh: string; auth: string } }, aparelho?: string) {
  return acao(async (sb, sessao) => {
    const ep = inscricao?.endpoint
    if (typeof ep !== 'string' || !/^https:\/\//.test(ep) || ep.length > 1000) throw new ErroDeUsuario('Inscrição inválida.')
    const { p256dh, auth } = inscricao.keys ?? {}
    if (typeof p256dh !== 'string' || typeof auth !== 'string') throw new ErroDeUsuario('Inscrição inválida.')
    // mesmo aparelho re-inscrito nesta conta: troca as chaves (outras contas
    // do aparelho têm a inscrição delas, que a RLS não deixa mexer aqui)
    await sb.from('push_inscricoes').delete().eq('endpoint', ep)
    ok(await sb.from('push_inscricoes').insert({ user_id: sessao.userId, endpoint: ep, p256dh, auth, aparelho: texto(aparelho, 80) || null }))
    return null
  })
}

/** Este aparelho recebe os avisos desta conta? */
export async function avisosNoAparelho(endpoint: string) {
  return acao(async (sb) => {
    const r = ok(await sb.from('push_inscricoes').select('id').eq('endpoint', String(endpoint ?? '')).limit(1))
    return (r?.length ?? 0) > 0
  })
}

export async function cancelarAvisos(endpoint: string) {
  return acao(async (sb) => {
    ok(await sb.from('push_inscricoes').delete().eq('endpoint', String(endpoint ?? '')))
    return null
  })
}
