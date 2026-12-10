/**
 * Erro do Supabase/Postgres → frase para a pessoa. As funções do banco já
 * levantam mensagens em português (raise exception); o resto vira genérico.
 */
export function mensagemDoErro(e: { message?: string; code?: string } | null | undefined, padrao = 'Não deu certo. Tente de novo.'): string {
  if (!e) return padrao
  const msg = e.message ?? ''
  if (e.code === 'P0001' || e.code === 'P0002') return msg
  if (e.code === '23503') return 'Categoria ou cartão não encontrado.'
  if (e.code === '23505') return 'Já existe um cadastro com esse nome.'
  if (e.code === '23514' || e.code === '23502') return 'Algum campo está faltando ou inválido.'
  if (e.code === '42501') return 'Sem permissão para isso.'
  if (/fetch failed|network/i.test(msg)) return 'Sem conexão. Confira a internet e tente de novo.'
  return padrao
}
