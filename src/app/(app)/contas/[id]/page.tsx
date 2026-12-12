import { notFound } from 'next/navigation'
import { compromisso, contasRecebimento } from '@/lib/db/leituras'
import { hojeBrasil } from '@/lib/domain/datas'
import { ContaDetalhe } from '@/components/contas/ContaDetalhe'

export const metadata = { title: 'Conta · Connect Controle' }

export default async function ContaPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound()
  const [dados, contas] = await Promise.all([compromisso(id), contasRecebimento()])
  if (!dados) notFound()
  return <ContaDetalhe conta={dados.conta} parcelas={dados.parcelas} hoje={hojeBrasil()} contas={contas} />
}
