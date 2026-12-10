'use server'

import { redirect } from 'next/navigation'
import { revalidatePath } from 'next/cache'
import { createClient } from '@/lib/supabase/server'
import { getSessao } from '@/lib/sessao'
import { gravarContasSalvas, lerContasSalvas, type ContaSalva } from '@/lib/contas'
import type { Resposta } from '@/lib/types'

type Supa = Awaited<ReturnType<typeof createClient>>

/** A conta aberta agora, pronta para ir para a lista do aparelho. */
async function contaAtual(sb: Supa): Promise<ContaSalva | null> {
  const sessao = await getSessao()
  const { data } = await sb.auth.getSession()
  const rt = data.session?.refresh_token
  if (!sessao || !rt || data.session?.user.id !== sessao.userId) return null
  const apelido = (sessao.perfil.config as { apelido?: unknown } | null)?.apelido
  return {
    id: sessao.userId,
    email: sessao.email ?? data.session.user.email ?? '',
    nome: sessao.perfil.nome,
    apelido: typeof apelido === 'string' ? apelido : null,
    rt,
  }
}

/**
 * Entra em mais uma conta sem sair da atual (que fica salva no aparelho).
 * useActionState: (estado, FormData).
 */
export async function adicionarConta(_: unknown, fd: FormData): Promise<Resposta> {
  const email = typeof fd.get('email') === 'string' ? String(fd.get('email')).trim().toLowerCase() : ''
  const senha = typeof fd.get('senha') === 'string' ? String(fd.get('senha')) : ''
  if (!email || !senha) return { ok: false, erro: 'Preencha e-mail e senha.' }

  const sb = await createClient()
  const atual = await contaAtual(sb)
  if (atual && atual.email.toLowerCase() === email) return { ok: false, erro: 'Você já está nessa conta.' }

  const { data, error } = await sb.auth.signInWithPassword({ email, password: senha })
  if (error || !data.user) {
    if (error && /invalid login/i.test(error.message)) return { ok: false, erro: 'E-mail ou senha errados.' }
    return { ok: false, erro: 'Não consegui entrar. Tente de novo.' }
  }
  const salvas = await lerContasSalvas()
  await gravarContasSalvas([...(atual ? [atual] : []), ...salvas].filter((c) => c.id !== data.user.id))
  revalidatePath('/', 'layout')
  return { ok: true, dados: undefined }
}

/** Troca para outra conta já salva no aparelho (sem senha). */
export async function trocarConta(id: string): Promise<Resposta> {
  const sb = await createClient()
  const salvas = await lerContasSalvas()
  const alvo = salvas.find((c) => c.id === id)
  if (!alvo) return { ok: false, erro: 'Essa conta não está mais neste aparelho. Adicione de novo.' }

  const atual = await contaAtual(sb)
  if (atual?.id === id) return { ok: true, dados: undefined }

  const { data, error } = await sb.auth.refreshSession({ refresh_token: alvo.rt })
  if (error || !data.session || data.session.user.id !== id) {
    await gravarContasSalvas(salvas.filter((c) => c.id !== id))
    revalidatePath('/', 'layout')
    return { ok: false, erro: `A conta ${alvo.email} saiu do aparelho. Entre nela de novo.` }
  }
  await gravarContasSalvas([...(atual ? [atual] : []), ...salvas.filter((c) => c.id !== id)])
  revalidatePath('/', 'layout')
  return { ok: true, dados: undefined }
}

/**
 * Tira uma conta (não aberta) da lista do aparelho. O acesso guardado só
 * existia neste cookie, então ao apagar ele ninguém mais usa aquela sessão.
 */
export async function esquecerConta(id: string): Promise<Resposta> {
  await gravarContasSalvas((await lerContasSalvas()).filter((c) => c.id !== id))
  revalidatePath('/', 'layout')
  return { ok: true, dados: undefined }
}

/**
 * Sai da conta aberta. Se houver outra salva no aparelho, abre ela;
 * senão vai para o login.
 */
export async function sairDaConta() {
  const sb = await createClient()
  await sb.auth.signOut({ scope: 'local' })
  let salvas = await lerContasSalvas()
  while (salvas.length) {
    const [prox, ...resto] = salvas
    salvas = resto
    const { data } = await sb.auth.refreshSession({ refresh_token: prox.rt })
    if (data.session) {
      await gravarContasSalvas(resto)
      revalidatePath('/', 'layout')
      redirect('/')
    }
  }
  await gravarContasSalvas([])
  redirect('/login')
}
