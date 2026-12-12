import type { Database } from './database.types'
import type { Iso } from './domain/datas'

type Tabelas = Database['public']['Tables']
type Views = Database['public']['Views']

export type Perfil = Tabelas['perfis']['Row']
export type Categoria = Tabelas['categorias']['Row']
export type Cartao = Tabelas['cartoes']['Row']
export type Compromisso = Tabelas['compromissos']['Row']
export type Parcela = Tabelas['parcelas']['Row']
export type ContaRecebimento = Tabelas['contas_recebimento']['Row']

/** Linhas das views (o gerador marca tudo como opcional; aqui fica o formato real). */
type Cheio<T> = { [K in keyof T]-?: NonNullable<T[K]> }
type ParcelaViewBruta = Cheio<Views['v_parcelas']['Row']>
export type ParcelaView = Omit<ParcelaViewBruta,
  'pago_em' | 'valor_pago' | 'observacao' | 'categoria_id' | 'cartao_id' | 'forma_pagamento' | 'total_parcelas' |
  'categoria' | 'categoria_icone' | 'categoria_cor' | 'cartao' | 'situacao' |
  'conta_recebimento_id' | 'conta_recebimento' | 'conta_recebimento_cor'> & {
  pago_em: Iso | null
  valor_pago: number | null
  observacao: string | null
  categoria_id: string | null
  cartao_id: string | null
  forma_pagamento: string | null
  total_parcelas: number | null
  categoria: string | null
  categoria_icone: string | null
  categoria_cor: string | null
  cartao: string | null
  situacao: SituacaoParcela
  conta_recebimento_id: string | null
  conta_recebimento: string | null
  conta_recebimento_cor: string | null
}
export type SituacaoParcela = 'paga' | 'atrasada' | 'hoje' | 'aberta'

export type CompromissoView = Compromisso & {
  categoria: string | null
  categoria_icone: string | null
  categoria_cor: string | null
  cartao: string | null
  parcelas_abertas: number
  parcelas_pagas: number
  valor_aberto: number
  valor_pago: number
  proximo_vencimento: Iso | null
  termina_em: Iso | null
  situacao: 'ativa' | 'quitada' | 'encerrada'
  conta_recebimento: string | null
}

export type Fatura = Cheio<Views['v_faturas']['Row']>

/** O que resumo_mes devolve (tela Início). */
export interface ResumoMes {
  mes: Iso
  hoje: Iso
  entradas_previstas: number
  entradas_recebidas: number
  saidas_previstas: number
  saidas_pagas: number
  saidas_a_pagar: number
  fixas_do_mes: number
  parcelas_do_mes: number
  avulsos_do_mes: number
  saidas_mes_anterior: number
  atrasadas_qtd: number
  atrasadas_valor: number
  hoje_qtd: number
  hoje_valor: number
  proximos_7_dias_valor: number
  divida_total: number
  divida_parcelas: number
  saldo_previsto: number
  saldo_atual: number
}

export type MesBalanco = Database['public']['Functions']['balanco_mensal']['Returns'][number]
export type GastoCategoria = Database['public']['Functions']['gastos_por_categoria']['Returns'][number]

/** Resposta padrão das server actions. */
export type Resposta<T = undefined> = { ok: true; dados: T } | { ok: false; erro: string }
