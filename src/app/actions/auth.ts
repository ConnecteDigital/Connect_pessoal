'use server'

import { headers } from 'next/headers'
import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import type { Resposta } from '@/lib/types'

const email = (v: FormDataEntryValue | null) => (typeof v === 'string' ? v.trim().toLowerCase() : '')

/** Login com e-mail e senha. Contas são criadas pelo administrador (sem cadastro aberto). */
export async function entrar(_: unknown, fd: FormData): Promise<Resposta> {
  const e = email(fd.get('email'))
  const senha = typeof fd.get('senha') === 'string' ? String(fd.get('senha')) : ''
  if (!e || !senha) return { ok: false, erro: 'Preencha e-mail e senha.' }
  const sb = await createClient()
  const { error } = await sb.auth.signInWithPassword({ email: e, password: senha })
  if (error) {
    if (/invalid login/i.test(error.message)) return { ok: false, erro: 'E-mail ou senha errados.' }
    if (/fetch failed|network/i.test(error.message)) return { ok: false, erro: 'Sem conexão. Tente de novo.' }
    return { ok: false, erro: 'Não consegui entrar. Tente de novo.' }
  }
  redirect('/')
}

export async function sair() {
  const sb = await createClient()
  await sb.auth.signOut()
  redirect('/login')
}

/** Manda o link de "criar nova senha" para o e-mail. Responde igual exista ou não a conta. */
export async function esqueciSenha(_: unknown, fd: FormData): Promise<Resposta> {
  const e = email(fd.get('email'))
  if (!e) return { ok: false, erro: 'Informe seu e-mail.' }
  const h = await headers()
  const origem = `${h.get('x-forwarded-proto') ?? 'https'}://${h.get('x-forwarded-host') ?? h.get('host')}`
  const sb = await createClient()
  await sb.auth.resetPasswordForEmail(e, { redirectTo: `${origem}/auth/confirmar?proximo=/nova-senha` })
  return { ok: true, dados: undefined }
}

/** Define a senha nova (logado pelo link do e-mail). */
export async function definirSenha(_: unknown, fd: FormData): Promise<Resposta> {
  const senha = typeof fd.get('senha') === 'string' ? String(fd.get('senha')) : ''
  if (senha.length < 8) return { ok: false, erro: 'A senha precisa de pelo menos 8 caracteres.' }
  const sb = await createClient()
  const { error } = await sb.auth.updateUser({ password: senha })
  if (error) return { ok: false, erro: 'Link vencido. Peça outro em "Esqueci a senha".' }
  redirect('/')
}
