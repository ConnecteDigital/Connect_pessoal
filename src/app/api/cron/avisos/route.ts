import { createAdminClient } from '@/lib/supabase/admin'
import { enviarPush, pushConfigurado } from '@/lib/push'
import { textoDoAviso, type ContaAvisar } from '@/lib/domain/avisos'
import { hojeBrasil } from '@/lib/domain/datas'

/**
 * Rotina diária (Vercel Cron, ver vercel.json): estende as contas fixas de
 * todo mundo e manda a notificação das contas que vencem hoje / em breve.
 * A Vercel chama com "Authorization: Bearer CRON_SECRET".
 */
export const maxDuration = 60

export async function GET(req: Request) {
  const segredo = process.env.CRON_SECRET
  if (!segredo || req.headers.get('authorization') !== `Bearer ${segredo}`) {
    return Response.json({ ok: false }, { status: 401 })
  }

  const sb = createAdminClient()
  const hoje = hojeBrasil()
  const extendidas = await sb.rpc('garantir_recorrencias_todos')
  if (extendidas.error) console.error('[cron] recorrências', extendidas.error.message)

  if (!pushConfigurado()) return Response.json({ ok: true, hoje, push: 'sem chaves VAPID' })

  const { data: pendentes, error } = await sb.rpc('avisos_pendentes', { p_dia: hoje, p_canal: 'push' })
  if (error) {
    console.error('[cron] avisos', error.message)
    return Response.json({ ok: false, erro: error.message }, { status: 500 })
  }

  const porPessoa = new Map<string, ContaAvisar[]>()
  for (const p of pendentes ?? []) {
    const l = porPessoa.get(p.user_id) ?? []
    l.push({ parcela_id: p.parcela_id, descricao: p.descricao, valor: Number(p.valor), dias_para_vencer: p.dias_para_vencer })
    porPessoa.set(p.user_id, l)
  }

  // nome da conta ("Família") para quem tem mais de uma conta no mesmo iPhone
  const { data: perfis } = await sb.from('perfis').select('id, config').in('id', [...porPessoa.keys()])
  const apelidos = new Map((perfis ?? []).map((p) => [p.id, (p.config as { apelido?: unknown } | null)?.apelido]))

  let enviados = 0
  let pessoas = 0
  for (const [userId, contas] of porPessoa) {
    const texto = textoDoAviso(contas)
    if (!texto) continue
    const apelido = apelidos.get(userId)
    const msg = typeof apelido === 'string' && apelido ? { ...texto, titulo: `${apelido} · ${texto.titulo}` } : texto
    const { data: aparelhos } = await sb.from('push_inscricoes').select('id, endpoint, p256dh, auth').eq('user_id', userId)
    if (!aparelhos?.length) continue
    let algum = false
    for (const a of aparelhos) {
      const r = await enviarPush(a, { ...msg, url: `/trocar?conta=${userId}&para=/agenda`, tag: `vencimentos-${userId}-${hoje}` })
      if (r === 'ok') { algum = true; enviados++ }
      if (r === 'expirada') await sb.from('push_inscricoes').delete().eq('id', a.id)
    }
    if (algum) {
      pessoas++
      for (const c of contas) await sb.rpc('registrar_aviso', { p_parcela: c.parcela_id, p_canal: 'push', p_dia: hoje })
    }
  }
  return Response.json({ ok: true, hoje, pessoas, enviados })
}
