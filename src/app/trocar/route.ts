import { NextResponse } from 'next/server'
import { getSessao } from '@/lib/sessao'
import { trocarConta } from '@/app/actions/contas'

/**
 * Abre o app já na conta certa (link das notificações):
 * /trocar?conta=<id>&para=/agenda. Só troca para contas salvas neste aparelho.
 */
export async function GET(req: Request) {
  const url = new URL(req.url)
  const conta = url.searchParams.get('conta') ?? ''
  const para = url.searchParams.get('para') ?? '/'
  const destino = new URL(para.startsWith('/') && !para.startsWith('//') ? para : '/', url.origin)
  const sessao = await getSessao()
  if (sessao && conta && conta !== sessao.userId && /^[0-9a-f-]{36}$/i.test(conta)) await trocarConta(conta)
  return NextResponse.redirect(destino)
}
