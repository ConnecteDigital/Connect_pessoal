import { redirect } from 'next/navigation'
import { getSessao } from '@/lib/sessao'
import { carregarCarteira, cartoes, categorias, usoDasContasNoMes } from '@/lib/db/leituras'
import { Cabecalho } from '@/components/ui/Cabecalho'
import { Revelar } from '@/components/ui/Revelar'
import { Ajustes } from '@/components/ajustes/Ajustes'

export const metadata = { title: 'Ajustes · Connect Controle' }

export default async function AjustesPage({ searchParams }: { searchParams: Promise<{ novo?: string }> }) {
  const { novo } = await searchParams
  const sessao = await getSessao()
  if (!sessao) redirect('/login')
  const [ks, carteira, cats, contas] = await Promise.all([cartoes(true), carregarCarteira(), categorias(), usoDasContasNoMes(undefined, true)])
  return (
    <main className="pt-seguro pb-abas px-4">
      <Revelar>
        <Cabecalho voltar={{ href: '/', rotulo: 'Início' }} titulo="Ajustes" />
      </Revelar>
      <Ajustes
        perfil={sessao.perfil}
        email={sessao.email}
        cartoes={ks}
        carteira={carteira}
        categorias={cats}
        contas={contas}
        vapid={process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY ?? null}
        novoCartao={novo === 'cartao'}
        novaConta={novo === 'conta'}
      />
    </main>
  )
}
