import { createServerClient } from '@supabase/ssr'
import { NextResponse, type NextRequest } from 'next/server'
import { SUPABASE_URL, SUPABASE_ANON_KEY, isSupabaseConfigured } from './config'

// públicas: login, troca de senha pelo link do e-mail, rotas de servidor que se
// autenticam sozinhas (cron com CRON_SECRET) e arquivos do PWA
const PUBLIC_PATHS = ['/login', '/auth/', '/api/cron/', '/manifest.webmanifest', '/sw.js']

export async function updateSession(request: NextRequest) {
  let response = NextResponse.next({ request })

  // Supabase ainda não foi configurado (sem projeto criado / .env.local
  // vazio) — deixa passar sem exigir login, já que não há sessão real
  // possível ainda. Cada página trata a ausência de dados por conta própria.
  if (!isSupabaseConfigured) {
    return response
  }

  const supabase = createServerClient(
    SUPABASE_URL,
    SUPABASE_ANON_KEY,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll()
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value))
          response = NextResponse.next({ request })
          cookiesToSet.forEach(({ name, value, options }) =>
            response.cookies.set(name, value, options)
          )
        },
      },
    }
  )

  // getClaims valida o JWT localmente (chave ES256 pública, em cache) e só
  // vai ao Supabase quando precisa renovar a sessão — bem mais rápido que getUser.
  const { data } = await supabase.auth.getClaims()
  const user = data?.claims?.sub ? { id: data.claims.sub } : null

  const isPublicPath = PUBLIC_PATHS.some((path) => request.nextUrl.pathname.startsWith(path))

  if (!user && !isPublicPath) {
    // rota de API sem login responde 401 (não redireciona para uma página)
    if (request.nextUrl.pathname.startsWith('/api/')) {
      return NextResponse.json({ ok: false, erro: 'Faça login novamente.' }, { status: 401 })
    }
    const loginUrl = request.nextUrl.clone()
    loginUrl.pathname = '/login'
    return NextResponse.redirect(loginUrl)
  }

  // logado abrindo o login vai direto para o início
  if (user && request.nextUrl.pathname.startsWith('/login')) {
    const dashboardUrl = request.nextUrl.clone()
    dashboardUrl.pathname = '/'
    return NextResponse.redirect(dashboardUrl)
  }

  return response
}
