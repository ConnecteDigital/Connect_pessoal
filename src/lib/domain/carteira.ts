/**
 * Carteira: para cada cartão, a fatura ABERTA (ainda recebendo compras), a
 * FECHADA que falta pagar e quanto do limite está preso em parcelas.
 * Fatura do mês = parcelas que vencem naquele dia (ver v_faturas).
 */
import { diaNoMes, somarMeses, type Iso } from './datas'
import { vencimentoFatura } from './parcelas'

export interface CartaoBase {
  id: string
  nome: string
  final: string | null
  cor: string
  dia_fechamento: number
  dia_vencimento: number
  limite: number | null
}

export interface FaturaBase {
  cartao_id: string
  vencimento: Iso
  fechamento: Iso
  total: number
  em_aberto: number
  itens: number
  paga: boolean
}

export interface FaturaResumo {
  vencimento: Iso
  fechamento: Iso
  total: number
  em_aberto: number
  itens: number
}

export interface ResumoCartao extends CartaoBase {
  /** fatura do ciclo atual (fecha depois de hoje) */
  aberta: FaturaResumo
  /** fatura já fechada e ainda não paga (a mais antiga) */
  fechada: FaturaResumo | null
  /** soma de todas as parcelas em aberto neste cartão */
  comprometido: number
  /** limite - comprometido (null sem limite cadastrado) */
  disponivel: number | null
}

/** Próximo fechamento depois de hoje (no dia do fechamento a fatura já fechou). */
export function proximoFechamento(diaFechamento: number, hoje: Iso): Iso {
  const f = diaNoMes(hoje, diaFechamento)
  return f > hoje ? f : diaNoMes(somarMeses(hoje, 1), diaFechamento)
}

export function resumoCartao(c: CartaoBase, faturas: FaturaBase[], hoje: Iso): ResumoCartao {
  const minhas = faturas.filter((f) => f.cartao_id === c.id).sort((a, b) => a.vencimento.localeCompare(b.vencimento))
  const resumo = (f: FaturaBase): FaturaResumo => ({
    vencimento: f.vencimento, fechamento: f.fechamento, total: Number(f.total), em_aberto: Number(f.em_aberto), itens: f.itens,
  })

  const fechada = minhas.find((f) => f.fechamento <= hoje && Number(f.em_aberto) > 0)
  const aberta = minhas.find((f) => f.fechamento > hoje)
  const comprometido = Math.round(minhas.reduce((s, f) => s + Number(f.em_aberto), 0) * 100) / 100

  // ciclo sem nenhuma compra ainda: fatura zerada com as datas do ciclo atual
  const vazia = (): FaturaResumo => ({
    fechamento: proximoFechamento(c.dia_fechamento, hoje),
    vencimento: vencimentoFatura(c.dia_fechamento, c.dia_vencimento, hoje),
    total: 0, em_aberto: 0, itens: 0,
  })

  return {
    ...c,
    aberta: aberta ? resumo(aberta) : vazia(),
    fechada: fechada ? resumo(fechada) : null,
    comprometido,
    disponivel: c.limite == null ? null : Math.round((Number(c.limite) - comprometido) * 100) / 100,
  }
}
