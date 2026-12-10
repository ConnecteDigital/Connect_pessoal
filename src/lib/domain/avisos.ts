/** Texto da notificação de vencimento (uma por pessoa por dia, juntando as contas). */
import { reais } from './dinheiro'

export interface ContaAvisar {
  parcela_id: string
  descricao: string
  valor: number
  dias_para_vencer: number
}

export function textoDoAviso(contas: ContaAvisar[]): { titulo: string; corpo: string } | null {
  if (!contas.length) return null
  const hoje = contas.filter((c) => c.dias_para_vencer <= 0)
  const depois = contas.filter((c) => c.dias_para_vencer > 0)
  const total = contas.reduce((s, c) => s + Number(c.valor), 0)
  const lista = (cs: ContaAvisar[]) => cs.slice(0, 3).map((c) => `${c.descricao} ${reais(c.valor)}`).join(', ') + (cs.length > 3 ? ` e mais ${cs.length - 3}` : '')

  let titulo: string
  if (hoje.length && !depois.length) titulo = hoje.length === 1 ? 'Conta vence hoje' : `${hoje.length} contas vencem hoje`
  else if (!hoje.length) {
    const d = Math.min(...depois.map((c) => c.dias_para_vencer))
    titulo = `${depois.length === 1 ? 'Conta vence' : `${depois.length} contas vencem`} ${d === 1 ? 'amanhã' : `em ${d} dias`}`
  } else titulo = `${contas.length} contas para pagar`

  const partes = []
  if (hoje.length) partes.push(`Hoje: ${lista(hoje)}`)
  if (depois.length) partes.push(`${hoje.length ? 'Em breve' : 'Vence'}: ${lista(depois)}`)
  return { titulo: `${titulo} · ${reais(total)}`, corpo: partes.join('. ') }
}
