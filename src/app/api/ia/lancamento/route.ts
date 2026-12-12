import { getSessao } from '@/lib/sessao'
import { categorias, cartoes, contasRecebimento } from '@/lib/db/leituras'
import { hojeBrasil } from '@/lib/domain/datas'
import { ESQUEMA_IA, instrucaoIA, sugestoesDaIA } from '@/lib/domain/ia-lancamento'
import { anotarUso, chamarGemini, entradaDoForm, respostaErro } from '@/lib/gemini'

/**
 * Lançar por áudio: recebe o áudio gravado (ou texto), manda para o Gemini e
 * devolve os lançamentos SUGERIDOS. Não grava nada: a pessoa confere na tela
 * e salva com a action criarLancamentos.
 * Route handler (e não server action) porque o áudio passa de 1 MB.
 */
export const maxDuration = 60

export async function POST(req: Request) {
  const sessao = await getSessao()
  if (!sessao) return respostaErro('Faça login novamente.', 401)
  if (!process.env.GEMINI_API_KEY) return respostaErro('A IA ainda não está ligada (falta GEMINI_API_KEY na Vercel).')

  let fd: FormData
  try {
    fd = await req.formData()
  } catch {
    return respostaErro('Não consegui ler o envio. Tente de novo.', 400)
  }
  const e = await entradaDoForm(fd)
  if (!e.ok) return respostaErro(e.erro, 400)

  const hoje = hojeBrasil()
  const [cats, cards, contas] = await Promise.all([categorias(), cartoes(), contasRecebimento()])
  const ctx = {
    hoje,
    categorias: cats.filter((c) => !c.arquivada).map((c) => ({ id: c.id, nome: c.nome, natureza: c.natureza as 'saida' | 'entrada' })),
    cartoes: cards.map((k) => ({ id: k.id, nome: k.nome })),
    contas: contas.map((k) => ({ id: k.id, nome: k.nome })),
  }

  const r = await chamarGemini({ instrucao: instrucaoIA(hoje, ctx.categorias, ctx.cartoes, ctx.contas), schema: ESQUEMA_IA, entrada: e.entrada })
  await anotarUso(fd.getAll('audio').length ? 'audio' : 'texto', r, sessao.userId)
  if (!r.ok) return respostaErro(r.erro)

  const { lancamentos, resumo } = sugestoesDaIA(r.dados, ctx)
  if (!lancamentos.length) return respostaErro('Não entendi nenhum gasto. Fale o que foi e o valor (ex.: "gastei 80 de gasolina").')
  return Response.json({ ok: true, lancamentos, resumo })
}
