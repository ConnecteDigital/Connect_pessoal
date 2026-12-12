import { notFound } from 'next/navigation'
import { carregarCarteira, faturas, itensDaFatura } from '@/lib/db/leituras'
import { hojeBrasil, inicioMes, isoValido, somarMeses } from '@/lib/domain/datas'
import { FaturaTela } from '@/components/cartao/FaturaTela'

export const metadata = { title: 'Cartão · Connect Controle' }

export default async function CartaoPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ fatura?: string; valor?: string }> }) {
  const [{ id }, sp] = await Promise.all([params, searchParams])
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound()
  const hoje = hojeBrasil()
  const [carteira, lista] = await Promise.all([carregarCarteira(hoje), faturas(id, somarMeses(inicioMes(hoje), -6))])
  const cartao = carteira.find((c) => c.id === id)
  if (!cartao) notFound()

  // fatura mostrada: a pedida; senão a fechada em aberto; senão a aberta
  const padrao = cartao.fechada?.vencimento ?? cartao.aberta.vencimento
  const escolhida = isoValido(sp.fatura) ? sp.fatura : padrao
  const vencimentos = [...new Set([...lista.map((f) => f.vencimento), cartao.aberta.vencimento])].sort()
  const itens = await itensDaFatura(id, escolhida)

  return <FaturaTela key={escolhida} cartao={cartao} faturas={lista} vencimentos={vencimentos} vencimento={escolhida} itens={itens} hoje={hoje} abrirValor={sp.valor === '1'} />
}
