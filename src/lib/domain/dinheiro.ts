/** Dinheiro em reais: mostrar e ler o que a pessoa digitou ou falou. */

const BRL = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' })
const BRL_CURTO = new Intl.NumberFormat('pt-BR', { notation: 'compact', maximumFractionDigits: 1 })

/** "R$ 1.234,56" */
export function reais(n: number | string | null | undefined): string {
  return BRL.format(Number(n) || 0).replace(/ /g, ' ')
}

/** "R$ 43,9 mil" para números grandes em gráfico/cartão pequeno. */
export function reaisCurto(n: number | string | null | undefined): string {
  const v = Number(n) || 0
  return Math.abs(v) < 10_000 ? reais(v) : `R$ ${BRL_CURTO.format(v).replace(/ /g, ' ')}`
}

export function centavos(n: number): number {
  return Math.round(n * 100) / 100
}

/**
 * Lê valor escrito do jeito brasileiro ou não:
 * "1.234,56" · "1234,56" · "1234.56" · "R$ 50" · "1.500" (mil e quinhentos).
 * Devolve null se não der para entender.
 */
export function lerValor(entrada: unknown): number | null {
  if (typeof entrada === 'number') return Number.isFinite(entrada) ? centavos(entrada) : null
  if (typeof entrada !== 'string') return null
  let s = entrada.replace(/r\$|\s/gi, '')
  if (!s || !/^-?[\d.,]+$/.test(s)) return null
  if (s.includes(',')) {
    // vírgula = decimal; pontos = milhar
    s = s.replace(/\./g, '').replace(',', '.')
  } else {
    const pontos = s.split('.').length - 1
    // "1.500" ou "1.234.567" = milhar; "15.5" = decimal
    if (pontos > 1 || /^\-?\d{1,3}\.\d{3}$/.test(s)) s = s.replace(/\./g, '')
  }
  const n = Number(s)
  return Number.isFinite(n) ? centavos(n) : null
}
