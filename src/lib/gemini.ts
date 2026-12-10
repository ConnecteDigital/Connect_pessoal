import 'server-only'
import { createClient } from '@/lib/supabase/server'
import { LIMITE_AUDIO_BYTES, LIMITE_TEXTO_IA, textoDaResposta } from '@/lib/domain/ia-lancamento'

/**
 * Gemini (Interactions API), igual ao Connect Controle: pede ao Google para
 * não guardar a conversa; o uso (tokens e custo) fica só na tabela ia_uso.
 */
const URL_GEMINI = 'https://generativelanguage.googleapis.com/v1beta/interactions'
export const MODELO_PADRAO = 'gemini-3.5-flash-lite'

/** Preço por 1 milhão de tokens, em dólar (entrada inclui áudio; saída inclui o raciocínio). */
const PRECOS: Record<string, { entrada: number; saida: number }> = {
  'gemini-3.5-flash-lite': { entrada: 0.3, saida: 2.5 },
  'gemini-3.5-flash': { entrada: 0.6, saida: 5 },
}

export function custoUsd(modelo: string, entrada: number, saida: number): number {
  const p = PRECOS[modelo] ?? PRECOS[MODELO_PADRAO]
  return Math.round(((entrada * p.entrada + saida * p.saida) / 1_000_000) * 1e6) / 1e6
}

export type EntradaIA = { type: 'text'; text: string } | { type: 'audio'; data: string; mime_type: string }
export interface UsoGemini { modelo: string; entrada: number; saida: number }

export const respostaErro = (erro: string, status = 200) => Response.json({ ok: false, erro }, { status })

const TIPOS_AUDIO: Record<string, string> = {
  wav: 'audio/wav', ogg: 'audio/ogg', oga: 'audio/ogg', opus: 'audio/ogg', mp3: 'audio/mp3', mpeg: 'audio/mpeg',
  m4a: 'audio/m4a', mp4: 'audio/m4a', aac: 'audio/aac', webm: 'audio/webm', flac: 'audio/flac',
}

/** Tipo de áudio que o Gemini aceita (o iPhone grava em mp4/m4a; o WhatsApp manda ogg). */
export function tipoDoAudio(f: { type: string; name?: string }): string | null {
  const t = f.type.split(';')[0].trim().toLowerCase()
  if (t === 'audio/x-m4a' || t === 'audio/mp4') return 'audio/m4a'
  if (t === 'audio/x-wav' || t === 'audio/wave') return 'audio/wav'
  if (t === 'audio/opus') return 'audio/ogg'
  if (t && Object.values(TIPOS_AUDIO).includes(t)) return t
  const ext = f.name?.split('.').pop()?.toLowerCase() ?? ''
  return TIPOS_AUDIO[ext] ?? null
}

/** Lê do FormData os áudios (campo "audio", pode repetir) e o texto ("texto"). */
export async function entradaDoForm(fd: FormData): Promise<{ ok: true; entrada: EntradaIA[] } | { ok: false; erro: string }> {
  const audios = fd.getAll('audio').filter((a): a is File => a instanceof Blob && a.size > 0)
  const texto = typeof fd.get('texto') === 'string' ? String(fd.get('texto')).trim().slice(0, LIMITE_TEXTO_IA) : ''
  if (audios.reduce((s, a) => s + a.size, 0) > LIMITE_AUDIO_BYTES) return { ok: false, erro: 'Áudio grande demais. Grave um áudio mais curto.' }

  const entrada: EntradaIA[] = []
  if (audios.length) {
    entrada.push({ type: 'text', text: 'Áudio da pessoa contando os gastos/contas:' })
    for (const a of audios) {
      const tipo = tipoDoAudio(a)
      if (!tipo) return { ok: false, erro: 'Não consegui ler esse áudio. Grave pelo app ou mande mp3/m4a/ogg.' }
      entrada.push({ type: 'audio', data: Buffer.from(await a.arrayBuffer()).toString('base64'), mime_type: tipo })
    }
  }
  if (texto) entrada.push({ type: 'text', text: `O que a pessoa escreveu:\n\n${texto}` })
  if (!entrada.length) return { ok: false, erro: 'Grave um áudio ou escreva o gasto.' }
  return { ok: true, entrada }
}

type Resultado = ({ ok: true; dados: unknown } | { ok: false; erro: string }) & { uso: UsoGemini | null }

export async function chamarGemini(o: { instrucao: string; schema: object; entrada: EntradaIA[] }): Promise<Resultado> {
  const modelo = process.env.GEMINI_MODEL || MODELO_PADRAO
  let resp: Response
  try {
    resp = await fetch(URL_GEMINI, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': process.env.GEMINI_API_KEY ?? '', 'Api-Revision': '2026-05-20' },
      body: JSON.stringify({
        model: modelo,
        system_instruction: o.instrucao,
        input: o.entrada,
        response_format: { type: 'text', mime_type: 'application/json', schema: o.schema },
        generation_config: { thinking_level: 'low' },
        store: false,
      }),
      signal: AbortSignal.timeout(50_000),
      cache: 'no-store',
    })
  } catch {
    return { ok: false, erro: 'A IA demorou demais. Tente de novo.', uso: null }
  }

  const json = await resp.json().catch(() => null)
  const u = (json as { usage?: Record<string, unknown> } | null)?.usage ?? {}
  const num = (k: string) => (typeof u[k] === 'number' ? (u[k] as number) : 0)
  const uso: UsoGemini = { modelo, entrada: num('total_input_tokens'), saida: num('total_output_tokens') + num('total_thought_tokens') }
  const falha = (erro: string): Resultado => ({ ok: false, erro, uso })
  if (!resp.ok) {
    const msg = (json as { error?: { message?: string } } | null)?.error?.message ?? ''
    console.error('[ia] Gemini', resp.status, msg.slice(0, 300))
    if (resp.status === 429) return falha('A IA está no limite agora. Espere um minuto ou lance à mão.')
    if (resp.status === 400 && /api key/i.test(msg)) return falha('A chave da IA (GEMINI_API_KEY) está errada.')
    if (resp.status === 402 || resp.status === 403) return falha('A IA está sem crédito/permissão no Google. Lance à mão por enquanto.')
    return falha(`A IA deu erro (${resp.status}). Lance à mão.`)
  }
  const r = textoDaResposta(json)
  return r.ok ? { ok: true, dados: r.dados, uso } : falha(r.erro)
}

/** Anota o uso (se falhar, a IA funciona do mesmo jeito). */
export async function anotarUso(origem: string, r: Resultado, userId: string) {
  try {
    const sb = await createClient()
    const { error } = await sb.from('ia_uso').insert({
      user_id: userId,
      origem,
      modelo: r.uso?.modelo ?? process.env.GEMINI_MODEL ?? MODELO_PADRAO,
      ok: r.ok,
      tokens_entrada: r.uso?.entrada ?? 0,
      tokens_saida: r.uso?.saida ?? 0,
      custo_usd: r.uso ? custoUsd(r.uso.modelo, r.uso.entrada, r.uso.saida) : 0,
      resposta: (r.ok ? r.dados : { erro: r.erro }) as never,
    })
    if (error) console.error('[ia] uso', error.message)
  } catch (e) {
    console.error('[ia] uso', e)
  }
}
