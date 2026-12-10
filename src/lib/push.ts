import 'server-only'
import webpush from 'web-push'

/**
 * Web Push (notificação no iPhone com o app na tela de início, iOS 16.4+).
 * Chaves VAPID: gere uma vez com `npx web-push generate-vapid-keys`.
 */
export function pushConfigurado(): boolean {
  return Boolean(process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY && process.env.VAPID_PRIVATE_KEY)
}

let configurado = false
function configurar() {
  if (configurado) return
  webpush.setVapidDetails(
    process.env.VAPID_SUBJECT || 'mailto:avisos@connect-controle.app',
    process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY!,
    process.env.VAPID_PRIVATE_KEY!,
  )
  configurado = true
}

export interface InscricaoPush { endpoint: string; p256dh: string; auth: string }
export interface MensagemPush { titulo: string; corpo: string; url?: string; tag?: string }

/** Manda; devolve 'expirada' quando o aparelho cancelou (apagar a inscrição). */
export async function enviarPush(i: InscricaoPush, m: MensagemPush): Promise<'ok' | 'expirada' | 'erro'> {
  configurar()
  try {
    await webpush.sendNotification(
      { endpoint: i.endpoint, keys: { p256dh: i.p256dh, auth: i.auth } },
      JSON.stringify({ title: m.titulo, body: m.corpo, url: m.url ?? '/', tag: m.tag }),
      { TTL: 60 * 60 * 12, urgency: 'normal' },
    )
    return 'ok'
  } catch (e) {
    const status = (e as { statusCode?: number }).statusCode
    if (status === 404 || status === 410) return 'expirada'
    console.error('[push]', status, (e as Error).message)
    return 'erro'
  }
}
