/**
 * Simulação das parcelas ANTES de salvar ("vai ficar 10x de R$ 240, a última
 * em out/27"). É o espelho das funções do banco (compromisso_completar e
 * gerar_parcelas em supabase/migrations/0002_parcelas.sql): quem grava de
 * verdade é o banco; os testes garantem que as duas contas batem.
 */
import { diaNoMes, partes, somarMeses, type Iso } from './datas'
import { centavos } from './dinheiro'

export type TipoCompromisso = 'unica' | 'parcelada' | 'fixa'
export type Natureza = 'saida' | 'entrada'

export interface DiasCartao {
  dia_fechamento: number
  dia_vencimento: number
}

/** Compra no dia do fechamento ou depois cai na fatura seguinte. */
export function vencimentoFatura(diaFechamento: number, diaVencimento: number, dataCompra: Iso): Iso {
  let fechamento = diaNoMes(dataCompra, diaFechamento)
  if (dataCompra >= fechamento) fechamento = diaNoMes(somarMeses(dataCompra, 1), diaFechamento)
  if (diaVencimento > diaFechamento) return diaNoMes(fechamento, diaVencimento)
  return diaNoMes(somarMeses(fechamento, 1), diaVencimento)
}

export interface EntradaSimulacao {
  tipo: TipoCompromisso
  /** valor da parcela (ou do gasto, ou do mês na fixa) */
  valor?: number | null
  /** total da compra/contrato (parcelada) */
  valorTotal?: number | null
  numParcelas?: number | null
  parcelasPagasAntes?: number | null
  dataCompra: Iso
  primeiroVencimento?: Iso | null
  diaVencimento?: number | null
  cartao?: DiasCartao | null
  /** fixa: quantos meses mostrar (padrão 12) */
  meses?: number
}

export interface ParcelaSimulada {
  numero: number
  vencimento: Iso
  valor: number
}

export interface Simulacao {
  valorParcela: number
  valorTotal: number | null
  primeiroVencimento: Iso
  diaVencimento: number
  parcelas: ParcelaSimulada[]
  /** último vencimento (parcelada/única); null na fixa */
  terminaEm: Iso | null
}

export function simularParcelas(e: EntradaSimulacao): Simulacao | null {
  let primeiro = e.primeiroVencimento ?? null
  let dia = e.diaVencimento ?? null

  if (e.cartao) {
    dia = e.cartao.dia_vencimento
    primeiro = primeiro ?? vencimentoFatura(e.cartao.dia_fechamento, e.cartao.dia_vencimento, e.dataCompra)
  }
  if (!primeiro) {
    if (e.tipo === 'unica' || dia == null) {
      primeiro = e.dataCompra
    } else {
      let v = diaNoMes(e.dataCompra, dia)
      if (v < e.dataCompra) v = diaNoMes(somarMeses(e.dataCompra, 1), dia)
      primeiro = v
    }
  }
  dia = dia ?? partes(primeiro).dia

  const antes = e.parcelasPagasAntes ?? 0
  let valor = e.valor ?? null
  let total = e.valorTotal ?? null
  let n = 1

  if (e.tipo === 'unica') {
    valor = valor ?? total
    total = valor
  } else if (e.tipo === 'parcelada') {
    if (!e.numParcelas || e.numParcelas < 1 || antes >= e.numParcelas) return null
    n = e.numParcelas
    if (valor == null && total != null) valor = Math.trunc((total / n) * 100) / 100
    if (total == null && valor != null) total = centavos(valor * n)
  } else {
    total = null
  }
  if (valor == null || valor < 0) return null

  const parcelas: ParcelaSimulada[] = []
  if (e.tipo === 'unica') {
    parcelas.push({ numero: 1, vencimento: primeiro, valor })
  } else if (e.tipo === 'parcelada') {
    let resto = 0
    if (antes === 0 && total != null) {
      resto = centavos(total - valor * n)
      if (resto < 0 || resto >= 0.01 * n) resto = 0
    }
    for (let k = antes + 1; k <= n; k++) {
      parcelas.push({
        numero: k,
        vencimento: diaNoMes(somarMeses(primeiro, k - antes - 1), dia),
        valor: centavos(valor + (k === antes + 1 ? resto : 0)),
      })
    }
  } else {
    for (let k = 0; k < (e.meses ?? 12); k++) {
      parcelas.push({ numero: k + 1, vencimento: diaNoMes(somarMeses(primeiro, k), dia), valor })
    }
  }

  return {
    valorParcela: valor,
    valorTotal: total,
    primeiroVencimento: primeiro,
    diaVencimento: dia,
    parcelas,
    terminaEm: e.tipo === 'fixa' ? null : parcelas[parcelas.length - 1].vencimento,
  }
}

/** "21/48" para parcelada; "" para os outros tipos. */
export function rotuloParcela(numero: number, total: number | null | undefined): string {
  return total ? `${numero}/${total}` : ''
}
