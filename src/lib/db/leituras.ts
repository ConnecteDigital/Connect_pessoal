import { cache } from 'react'
import { createClient } from '@/lib/supabase/server'
import { fimMes, hojeBrasil, inicioMes, somarDias, somarMeses, type Iso } from '@/lib/domain/datas'
import type { Cartao, Categoria, ContaRecebimento, CompromissoView, Fatura, GastoCategoria, MesBalanco, ParcelaView, ResumoMes } from '@/lib/types'
import { resumoCartao, type FaturaBase, type ResumoCartao } from '@/lib/domain/carteira'
import { usoDasContas, type UsoConta } from '@/lib/domain/recebimento'

/**
 * Leituras de cada tela (server components). Tudo passa pela RLS: cada
 * pessoa só recebe o que é dela. Erro de leitura vira lista vazia + log,
 * para a tela abrir mesmo com o banco instável.
 */

function log(onde: string, e: { message?: string } | null) {
  if (e) console.error(`[db/${onde}]`, e.message)
}

// ---------- cadastros --------------------------------------------------------

export const categorias = cache(async (): Promise<Categoria[]> => {
  const sb = await createClient()
  const { data, error } = await sb.from('categorias').select('*').order('natureza', { ascending: false }).order('ordem').order('nome')
  log('categorias', error)
  return data ?? []
})

export const cartoes = cache(async (incluirArquivados = false): Promise<Cartao[]> => {
  const sb = await createClient()
  let q = sb.from('cartoes').select('*').order('nome')
  if (!incluirArquivados) q = q.eq('arquivado', false)
  const { data, error } = await q
  log('cartoes', error)
  return data ?? []
})

export const contasRecebimento = cache(async (incluirArquivadas = false): Promise<ContaRecebimento[]> => {
  const sb = await createClient()
  let q = sb.from('contas_recebimento').select('*').order('ordem').order('nome')
  if (!incluirArquivadas) q = q.eq('arquivada', false)
  const { data, error } = await q
  log('contas_recebimento', error)
  return (data ?? []).map((c) => ({ ...c, limite_mensal: c.limite_mensal == null ? null : Number(c.limite_mensal) }))
})

// ---------- Entradas (por mês e por conta/CNPJ) -------------------------------------

/**
 * Entradas que caíram ou vão cair no mês (pelo dia que caiu; se ainda não
 * caiu, pelo previsto).
 */
export async function entradasDoMes(mes: Iso): Promise<ParcelaView[]> {
  const sb = await createClient()
  const m0 = inicioMes(mes)
  const m1 = fimMes(mes)
  const { data, error } = await sb.from('v_parcelas').select('*').eq('natureza', 'entrada')
    .or(`and(pago_em.gte.${m0},pago_em.lte.${m1}),and(pago_em.is.null,vencimento.gte.${m0},vencimento.lte.${m1})`)
    .order('vencimento', { ascending: false })
  log('entradas', error)
  return (data ?? []) as ParcelaView[]
}

/** Quanto entrou em cada conta/CNPJ no mês (e no ano até o mês). */
export async function usoDasContasNoMes(mes: Iso = hojeBrasil(), incluirArquivadas = false): Promise<UsoConta[]> {
  const sb = await createClient()
  const contas = await contasRecebimento(incluirArquivadas)
  if (!contas.length) return []
  const y0 = `${mes.slice(0, 4)}-01-01`
  const m1 = fimMes(mes)
  const { data, error } = await sb.from('v_parcelas').select('conta_recebimento_id, vencimento, pago_em, valor_efetivo')
    .eq('natureza', 'entrada').not('conta_recebimento_id', 'is', null)
    .or(`and(pago_em.gte.${y0},pago_em.lte.${m1}),and(pago_em.is.null,vencimento.gte.${y0},vencimento.lte.${m1})`)
  log('uso_contas', error)
  return usoDasContas(contas, (data ?? []).map((e) => ({ ...e, valor_efetivo: Number(e.valor_efetivo) })) as never, mes)
}

// ---------- Carteira (cartões + faturas) ------------------------------------------

export async function carregarCarteira(hoje: Iso = hojeBrasil()): Promise<ResumoCartao[]> {
  const sb = await createClient()
  const [k, f] = await Promise.all([
    sb.from('cartoes').select('*').eq('arquivado', false).order('criado_em'),
    // faturas de 3 meses atrás em diante (as antigas em aberto + todas as futuras)
    sb.from('v_faturas').select('*').gte('vencimento', somarMeses(inicioMes(hoje), -3)).order('vencimento'),
  ])
  log('carteira', k.error ?? f.error)
  const faturas = (f.data ?? []) as FaturaBase[]
  return (k.data ?? []).map((c) => resumoCartao({ ...c, limite: c.limite == null ? null : Number(c.limite) }, faturas, hoje))
}

// ---------- Início ------------------------------------------------------------

export interface DadosInicio {
  hoje: Iso
  resumo: ResumoMes | null
  /** todas as parcelas do mês (régua do mês) */
  doMes: ParcelaView[]
  /** atrasadas + vencem nos próximos 7 dias (em aberto) */
  proximas: ParcelaView[]
  /** gastos feitos hoje (inclusive no cartão) */
  gastosDeHoje: ParcelaView[]
  categoriasDoMes: GastoCategoria[]
  carteira: ResumoCartao[]
  /** dívida no fim de cada mês, deste mês até daqui a 11 */
  dividaPrevista: { mes: Iso; divida: number }[]
  /** quando termina a última parcela */
  dividaTerminaEm: Iso | null
}

export async function carregarInicio(hoje: Iso = hojeBrasil()): Promise<DadosInicio> {
  const sb = await createClient()
  // resumo primeiro: ele completa as contas fixas antes das outras leituras
  const resumo = await sb.rpc('resumo_mes', { p_mes: hoje })
  const [doMes, proximas, deHoje, cats, carteira, previsao, fim] = await Promise.all([
    sb.from('v_parcelas').select('*').gte('vencimento', inicioMes(hoje)).lte('vencimento', fimMes(hoje)).order('vencimento'),
    sb.from('v_parcelas').select('*').is('pago_em', null).lte('vencimento', somarDias(hoje, 7)).order('vencimento').limit(40),
    sb.from('v_parcelas').select('*').eq('data_compra', hoje).eq('natureza', 'saida').order('valor', { ascending: false }).limit(40),
    sb.rpc('gastos_por_categoria', { p_inicio: inicioMes(hoje), p_fim: fimMes(hoje) }),
    carregarCarteira(hoje),
    sb.rpc('balanco_mensal', { p_ate: somarMeses(hoje, 11), p_meses: 12 }),
    sb.from('v_compromissos').select('termina_em').eq('tipo', 'parcelada').eq('situacao', 'ativa')
      .order('termina_em', { ascending: false }).limit(1).maybeSingle(),
  ])
  log('inicio/resumo', resumo.error)
  log('inicio/mes', doMes.error ?? proximas.error ?? deHoje.error)
  log('inicio/categorias', cats.error ?? previsao.error ?? fim.error)
  // compra parcelada aparece uma vez em "hoje" (a 1ª parcela, com o total da compra na tela)
  const vistos = new Set<string>()
  const gastosDeHoje = ((deHoje.data ?? []) as ParcelaView[]).filter((p) => !vistos.has(p.compromisso_id) && vistos.add(p.compromisso_id))
  return {
    hoje,
    resumo: (resumo.data as unknown as ResumoMes) ?? null,
    doMes: (doMes.data ?? []) as ParcelaView[],
    proximas: (proximas.data ?? []) as ParcelaView[],
    gastosDeHoje,
    categoriasDoMes: cats.data ?? [],
    carteira,
    dividaPrevista: (previsao.data ?? []).map((m) => ({ mes: m.mes, divida: Number(m.divida_fim_mes) })),
    dividaTerminaEm: (fim.data?.termina_em as Iso | undefined) ?? null,
  }
}

// ---------- Agenda (por dia) ---------------------------------------------------

/** Parcelas do mês (todas: pagas e em aberto), em ordem de vencimento. */
export async function parcelasDoMes(mes: Iso): Promise<ParcelaView[]> {
  const sb = await createClient()
  await sb.rpc('garantir_recorrencias')
  const { data, error } = await sb.from('v_parcelas').select('*')
    .gte('vencimento', inicioMes(mes)).lte('vencimento', fimMes(mes))
    .order('vencimento').order('natureza', { ascending: false }).order('descricao')
  log('agenda', error)
  return (data ?? []) as ParcelaView[]
}

/** Em aberto e já vencidas (de qualquer mês). */
export async function atrasadas(): Promise<ParcelaView[]> {
  const sb = await createClient()
  const { data, error } = await sb.from('v_parcelas').select('*').eq('situacao', 'atrasada').order('vencimento')
  log('atrasadas', error)
  return (data ?? []) as ParcelaView[]
}

// ---------- Contas -------------------------------------------------------------

export async function compromissos(filtro: { situacao?: CompromissoView['situacao']; tipo?: string; natureza?: string } = {}): Promise<CompromissoView[]> {
  const sb = await createClient()
  let q = sb.from('v_compromissos').select('*')
  if (filtro.situacao) q = q.eq('situacao', filtro.situacao)
  if (filtro.tipo) q = q.eq('tipo', filtro.tipo)
  if (filtro.natureza) q = q.eq('natureza', filtro.natureza)
  const { data, error } = await q.order('proximo_vencimento', { ascending: true, nullsFirst: false }).order('descricao')
  log('compromissos', error)
  return (data ?? []) as CompromissoView[]
}

export async function compromisso(id: string): Promise<{ conta: CompromissoView; parcelas: ParcelaView[] } | null> {
  const sb = await createClient()
  const [c, p] = await Promise.all([
    sb.from('v_compromissos').select('*').eq('id', id).maybeSingle(),
    sb.from('v_parcelas').select('*').eq('compromisso_id', id).order('numero'),
  ])
  log('compromisso', c.error ?? p.error)
  if (!c.data) return null
  return { conta: c.data as CompromissoView, parcelas: (p.data ?? []) as ParcelaView[] }
}

// ---------- Cartões / faturas ----------------------------------------------------

export async function faturas(cartaoId?: string, desde: Iso = somarMeses(inicioMes(hojeBrasil()), -2)): Promise<Fatura[]> {
  const sb = await createClient()
  let q = sb.from('v_faturas').select('*').gte('vencimento', desde)
  if (cartaoId) q = q.eq('cartao_id', cartaoId)
  const { data, error } = await q.order('vencimento')
  log('faturas', error)
  return (data ?? []) as Fatura[]
}

export async function itensDaFatura(cartaoId: string, vencimento: Iso): Promise<ParcelaView[]> {
  const sb = await createClient()
  const { data, error } = await sb.from('v_parcelas').select('*').eq('cartao_id', cartaoId).eq('vencimento', vencimento).order('data_compra')
  log('fatura/itens', error)
  return (data ?? []) as ParcelaView[]
}

// ---------- Balanço / relatórios ----------------------------------------------------

export interface DadosBalanco {
  meses: MesBalanco[]
  /** os próximos meses (quanto vai dever / pagar), para o gráfico de previsão */
  previsao: MesBalanco[]
  categorias: GastoCategoria[]
  maiores: ParcelaView[]
}

export async function carregarBalanco(mes: Iso = hojeBrasil(), meses = 6): Promise<DadosBalanco> {
  const sb = await createClient()
  const [hist, prev, cats, maiores] = await Promise.all([
    sb.rpc('balanco_mensal', { p_ate: mes, p_meses: meses }),
    sb.rpc('balanco_mensal', { p_ate: somarMeses(mes, 6), p_meses: 6 }),
    sb.rpc('gastos_por_categoria', { p_inicio: inicioMes(mes), p_fim: fimMes(mes) }),
    sb.from('v_parcelas').select('*').eq('natureza', 'saida')
      .gte('vencimento', inicioMes(mes)).lte('vencimento', fimMes(mes))
      .order('valor_efetivo', { ascending: false }).limit(5),
  ])
  log('balanco', hist.error ?? prev.error ?? cats.error ?? maiores.error)
  return {
    meses: hist.data ?? [],
    previsao: prev.data ?? [],
    categorias: cats.data ?? [],
    maiores: (maiores.data ?? []) as ParcelaView[],
  }
}

export async function gastosPorCategoria(inicio: Iso, fim: Iso, natureza: 'saida' | 'entrada' = 'saida'): Promise<GastoCategoria[]> {
  const sb = await createClient()
  const { data, error } = await sb.rpc('gastos_por_categoria', { p_inicio: inicio, p_fim: fim, p_natureza: natureza })
  log('categorias/gastos', error)
  return data ?? []
}
