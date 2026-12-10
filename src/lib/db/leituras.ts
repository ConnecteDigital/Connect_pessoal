import { cache } from 'react'
import { createClient } from '@/lib/supabase/server'
import { fimMes, hojeBrasil, inicioMes, somarDias, somarMeses, type Iso } from '@/lib/domain/datas'
import type { Cartao, Categoria, CompromissoView, Fatura, GastoCategoria, MesBalanco, ParcelaView, ResumoMes } from '@/lib/types'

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

// ---------- Início ------------------------------------------------------------

export interface DadosInicio {
  resumo: ResumoMes | null
  /** atrasadas + vencem nos próximos 7 dias (saídas e entradas em aberto) */
  proximas: ParcelaView[]
  /** gastos de hoje (compras com data de hoje) */
  gastosDeHoje: ParcelaView[]
  categoriasDoMes: GastoCategoria[]
}

export async function carregarInicio(hoje: Iso = hojeBrasil()): Promise<DadosInicio> {
  const sb = await createClient()
  const [resumo, proximas, deHoje, cats] = await Promise.all([
    sb.rpc('resumo_mes', { p_mes: hoje }),
    sb.from('v_parcelas').select('*').is('pago_em', null).lte('vencimento', somarDias(hoje, 7)).order('vencimento').limit(50),
    sb.from('v_parcelas').select('*').eq('data_compra', hoje).eq('natureza', 'saida').order('descricao').limit(50),
    sb.rpc('gastos_por_categoria', { p_inicio: inicioMes(hoje), p_fim: fimMes(hoje) }),
  ])
  log('inicio/resumo', resumo.error)
  log('inicio/proximas', proximas.error)
  log('inicio/hoje', deHoje.error)
  log('inicio/categorias', cats.error)
  return {
    resumo: (resumo.data as unknown as ResumoMes) ?? null,
    proximas: (proximas.data ?? []) as ParcelaView[],
    gastosDeHoje: ((deHoje.data ?? []) as ParcelaView[]).filter((p) => p.numero === 1 || p.tipo !== 'parcelada'),
    categoriasDoMes: cats.data ?? [],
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
