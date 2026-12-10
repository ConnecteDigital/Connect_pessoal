import 'server-only'
import { revalidatePath } from 'next/cache'
import { exigeSessao, NaoAutorizado, type Sessao } from '@/lib/sessao'
import { createClient } from '@/lib/supabase/server'
import { mensagemDoErro } from '@/lib/db/erro'
import type { Resposta } from '@/lib/types'

type Supa = Awaited<ReturnType<typeof createClient>>

/**
 * Toda server action passa por aqui: confere o login (actions são POST
 * públicos), roda, traduz o erro e atualiza as telas. Como quase tudo mexe
 * em várias telas (início, agenda, contas, balanço), revalida o app todo.
 */
export async function acao<T>(fn: (sb: Supa, sessao: Sessao) => Promise<T>): Promise<Resposta<T>> {
  try {
    const sessao = await exigeSessao()
    const sb = await createClient()
    const dados = await fn(sb, sessao)
    revalidatePath('/', 'layout')
    return { ok: true, dados }
  } catch (e) {
    if (e instanceof NaoAutorizado) return { ok: false, erro: e.message }
    if (e instanceof ErroDeUsuario) return { ok: false, erro: e.message }
    const pg = e as { message?: string; code?: string }
    if (!pg?.code) console.error('[acao]', e)
    return { ok: false, erro: mensagemDoErro(pg) }
  }
}

/** Erro com mensagem pronta para a pessoa. */
export class ErroDeUsuario extends Error {}

/** Lança o erro do Supabase para o `acao` traduzir. */
export function ok<T>(r: { data: T; error: { message: string; code?: string } | null }): T {
  if (r.error) throw r.error
  return r.data
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
export function id(v: unknown): string {
  if (typeof v !== 'string' || !UUID.test(v)) throw new ErroDeUsuario('Registro inválido.')
  return v
}
