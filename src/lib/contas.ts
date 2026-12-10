import 'server-only'
import { cookies } from 'next/headers'

/**
 * Contas salvas neste aparelho (troca de conta igual Instagram).
 * Fica num cookie httpOnly (o navegador não lê): para cada conta que NÃO
 * está aberta agora, o token de renovação da sessão dela. A conta aberta é
 * a sessão normal do Supabase. Trocar = guardar a atual aqui e renovar a outra.
 */

export interface ContaSalva {
  id: string
  email: string
  nome: string | null
  apelido: string | null
  /** refresh token da sessão (nunca vai para a tela) */
  rt: string
}
export type ContaNoAparelho = Omit<ContaSalva, 'rt'>

const COOKIE = 'cc-contas'
const MAX = 5

export async function lerContasSalvas(): Promise<ContaSalva[]> {
  const v = (await cookies()).get(COOKIE)?.value
  if (!v) return []
  try {
    const lista = JSON.parse(Buffer.from(v, 'base64url').toString('utf8'))
    return Array.isArray(lista)
      ? lista.filter((c): c is ContaSalva => c && typeof c.id === 'string' && typeof c.rt === 'string' && typeof c.email === 'string').slice(0, MAX)
      : []
  } catch {
    return []
  }
}

export async function gravarContasSalvas(lista: ContaSalva[]) {
  const jar = await cookies()
  const unicas = lista.filter((c, i) => lista.findIndex((x) => x.id === c.id) === i).slice(0, MAX)
  if (!unicas.length) {
    jar.delete(COOKIE)
    return
  }
  jar.set(COOKIE, Buffer.from(JSON.stringify(unicas)).toString('base64url'), {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
    maxAge: 60 * 60 * 24 * 400,
  })
}

/** As outras contas do aparelho, sem o token (para a tela). */
export async function outrasContas(atual: string): Promise<ContaNoAparelho[]> {
  return (await lerContasSalvas()).filter((c) => c.id !== atual).map((c) => ({ id: c.id, email: c.email, nome: c.nome, apelido: c.apelido }))
}
