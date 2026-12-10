import { type EmailOtpType } from '@supabase/supabase-js'
import { NextResponse, type NextRequest } from 'next/server'
import { createClient } from '@/lib/supabase/server'

/**
 * Link do e-mail (recuperar senha / convite). O modelo de e-mail do Supabase
 * deve apontar para: {{ .SiteURL }}/auth/confirmar?token_hash={{ .TokenHash }}&type=recovery
 * Também aceita o fluxo com ?code= (PKCE).
 */
export async function GET(req: NextRequest) {
  const url = req.nextUrl
  const proximo = url.searchParams.get('proximo')?.startsWith('/') ? url.searchParams.get('proximo')! : '/nova-senha'
  const sb = await createClient()

  const code = url.searchParams.get('code')
  const tokenHash = url.searchParams.get('token_hash')
  const type = url.searchParams.get('type') as EmailOtpType | null
  const { error } = code
    ? await sb.auth.exchangeCodeForSession(code)
    : tokenHash && type
      ? await sb.auth.verifyOtp({ token_hash: tokenHash, type })
      : { error: new Error('sem token') }

  const destino = url.clone()
  destino.search = ''
  destino.pathname = error ? '/login' : proximo
  if (error) destino.searchParams.set('erro', 'link')
  return NextResponse.redirect(destino)
}
