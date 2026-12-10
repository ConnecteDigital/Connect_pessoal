import { cache } from 'react'
import { createClient } from '@/lib/supabase/server'
import type { Perfil } from '@/lib/types'

export interface Sessao {
  userId: string
  email: string | null
  perfil: Perfil
}

/**
 * Usuário logado + perfil. Uma consulta por request (cache).
 * Devolve null sem login ou com o acesso desligado (perfis.ativo = false).
 */
export const getSessao = cache(async (): Promise<Sessao | null> => {
  const supabase = await createClient()
  // valida o JWT localmente; o banco ainda confere tudo pela RLS
  const { data: auth } = await supabase.auth.getClaims()
  const claims = auth?.claims
  if (!claims?.sub) return null

  const { data } = await supabase.from('perfis').select('*').eq('id', claims.sub).maybeSingle()
  if (!data || !data.ativo) return null
  return { userId: claims.sub, email: (claims.email as string | undefined) ?? data.email, perfil: data }
})

export class NaoAutorizado extends Error {
  constructor(msg = 'Faça login novamente.') {
    super(msg)
  }
}

/** Para server actions e rotas: garante login. */
export async function exigeSessao(): Promise<Sessao> {
  const s = await getSessao()
  if (!s) throw new NaoAutorizado()
  return s
}
