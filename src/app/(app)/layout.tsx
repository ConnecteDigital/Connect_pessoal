import { redirect } from 'next/navigation'
import { getSessao } from '@/lib/sessao'
import { cartoes, categorias } from '@/lib/db/leituras'
import { AppShell } from '@/components/shell/AppShell'
import { outrasContas } from '@/lib/contas'

/** Tudo que precisa de login. O "Lançar" recebe categorias e cartões daqui. */
export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const sessao = await getSessao()
  if (!sessao) redirect('/login')
  const [cats, ks, outras] = await Promise.all([categorias(), cartoes(), outrasContas(sessao.userId)])
  const apelido = (sessao.perfil.config as { apelido?: unknown } | null)?.apelido
  const conta = { id: sessao.userId, email: sessao.email ?? '', nome: sessao.perfil.nome, apelido: typeof apelido === 'string' ? apelido : null }
  return <AppShell dados={{ categorias: cats, cartoes: ks }} conta={conta} outras={outras}>{children}</AppShell>
}
