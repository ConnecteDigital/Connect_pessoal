import { redirect } from 'next/navigation'
import { getSessao } from '@/lib/sessao'
import { cartoes, categorias } from '@/lib/db/leituras'
import { AppShell } from '@/components/shell/AppShell'

/** Tudo que precisa de login. O "Lançar" recebe categorias e cartões daqui. */
export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const sessao = await getSessao()
  if (!sessao) redirect('/login')
  const [cats, ks] = await Promise.all([categorias(), cartoes()])
  return <AppShell dados={{ categorias: cats, cartoes: ks }}>{children}</AppShell>
}
