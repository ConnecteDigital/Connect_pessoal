/**
 * Onde o dinheiro entra (contas/CNPJs) e quanto já entrou em cada uma no mês.
 * Uma entrada conta no mês em que caiu (pago_em) ou, se ainda não caiu, no
 * mês em que está prevista (vencimento).
 */
import { inicioMes, type Iso } from './datas'

export interface ContaBase {
  id: string
  nome: string
  banco: string | null
  documento: string | null
  limite_mensal: number | null
  cor: string
  ordem: number
  arquivada: boolean
}

export interface EntradaBase {
  conta_recebimento_id: string | null
  vencimento: Iso
  pago_em: Iso | null
  valor_efetivo: number
}

export type SituacaoLimite = 'sem_limite' | 'livre' | 'perto' | 'batido'

export interface UsoConta extends ContaBase {
  /** já caiu neste mês */
  recebido: number
  /** caiu + ainda vai cair neste mês */
  previsto: number
  /** caiu no ano (até o fim deste mês) */
  ano: number
  /** quanto ainda cabe no mês (null sem limite) */
  folga: number | null
  /** 0–1+ do limite (previsto / limite) */
  uso: number | null
  situacao: SituacaoLimite
}

/** A partir de quanto do limite avisa que está perto. */
export const PERTO_DO_LIMITE = 0.85

const centavos = (n: number) => Math.round(n * 100) / 100
const quando = (e: EntradaBase) => e.pago_em ?? e.vencimento

export function situacaoLimite(previsto: number, limite: number | null): SituacaoLimite {
  if (!limite) return 'sem_limite'
  if (previsto >= limite) return 'batido'
  if (previsto >= limite * PERTO_DO_LIMITE) return 'perto'
  return 'livre'
}

/** Uso de cada conta no mês de `mes` (ordem do cadastro). */
export function usoDasContas(contas: ContaBase[], entradas: EntradaBase[], mes: Iso): UsoConta[] {
  const m0 = inicioMes(mes)
  const ano = m0.slice(0, 4)
  return [...contas]
    .sort((a, b) => a.ordem - b.ordem || a.nome.localeCompare(b.nome))
    .map((c) => {
      const minhas = entradas.filter((e) => e.conta_recebimento_id === c.id)
      const doMes = minhas.filter((e) => inicioMes(quando(e)) === m0)
      const recebido = centavos(doMes.filter((e) => e.pago_em).reduce((s, e) => s + Number(e.valor_efetivo), 0))
      const previsto = centavos(doMes.reduce((s, e) => s + Number(e.valor_efetivo), 0))
      const noAno = centavos(minhas.filter((e) => quando(e).slice(0, 4) === ano && inicioMes(quando(e)) <= m0)
        .reduce((s, e) => s + Number(e.valor_efetivo), 0))
      const limite = c.limite_mensal == null ? null : Number(c.limite_mensal)
      return {
        ...c,
        limite_mensal: limite,
        recebido,
        previsto,
        ano: noAno,
        folga: limite == null ? null : centavos(Math.max(0, limite - previsto)),
        uso: limite ? previsto / limite : null,
        situacao: situacaoLimite(previsto, limite),
      }
    })
}

/**
 * A conta para usar agora: a primeira (na ordem) que ainda tem folga no mês.
 * Sem nenhuma conta com limite: null (não há o que sugerir).
 */
export function contaSugerida(usos: UsoConta[]): UsoConta | null {
  const ativas = usos.filter((u) => !u.arquivada)
  if (!ativas.some((u) => u.limite_mensal)) return null
  return ativas.find((u) => u.situacao === 'livre' || u.situacao === 'perto' || u.situacao === 'sem_limite') ?? null
}

/** Quanto passa do limite se entrar `valor` nesta conta (0 = cabe). */
export function passaDoLimite(u: UsoConta, valor: number): number {
  if (!u.limite_mensal) return 0
  return centavos(Math.max(0, u.previsto + valor - u.limite_mensal))
}

/** CNPJ/CPF com pontuação (só para mostrar). */
export function formatarDocumento(d: string | null): string | null {
  if (!d) return null
  if (d.length === 14) return d.replace(/^(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})$/, '$1.$2.$3/$4-$5')
  if (d.length === 11) return d.replace(/^(\d{3})(\d{3})(\d{3})(\d{2})$/, '$1.$2.$3-$4')
  return d
}
