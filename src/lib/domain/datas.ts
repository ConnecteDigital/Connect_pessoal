/**
 * Datas como texto ISO "AAAA-MM-DD" (igual ao tipo date do banco): sem fuso,
 * sem surpresa de meia-noite. "Hoje" é sempre o de Brasília.
 */
export type Iso = string

const FUSO = 'America/Sao_Paulo'
const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro']
const DIAS_SEMANA = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado']

const p2 = (n: number) => String(n).padStart(2, '0')

export function iso(ano: number, mes: number, dia: number): Iso {
  return `${ano}-${p2(mes)}-${p2(dia)}`
}

export function partes(d: Iso): { ano: number; mes: number; dia: number } {
  const [ano, mes, dia] = d.slice(0, 10).split('-').map(Number)
  return { ano, mes, dia }
}

export function isoValido(d: unknown): d is Iso {
  if (typeof d !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(d)) return false
  const { ano, mes, dia } = partes(d)
  return ano >= 1900 && ano <= 2200 && mes >= 1 && mes <= 12 && dia >= 1 && dia <= ultimoDia(ano, mes)
}

export function hojeBrasil(agora: Date = new Date()): Iso {
  return new Intl.DateTimeFormat('en-CA', { timeZone: FUSO, year: 'numeric', month: '2-digit', day: '2-digit' }).format(agora)
}

export function ultimoDia(ano: number, mes: number): number {
  return new Date(Date.UTC(ano, mes, 0)).getUTCDate()
}

/** Dia "dia" no mês de "d"; se o mês não tem esse dia, o último (31 em fevereiro → 28/29). */
export function diaNoMes(d: Iso, dia: number): Iso {
  const { ano, mes } = partes(d)
  return iso(ano, mes, Math.min(dia, ultimoDia(ano, mes)))
}

/** Soma meses mantendo o dia (limitado ao fim do mês), como date + interval no Postgres. */
export function somarMeses(d: Iso, n: number): Iso {
  const { ano, mes, dia } = partes(d)
  const total = ano * 12 + (mes - 1) + n
  const a = Math.floor(total / 12)
  const m = (total % 12) + 1
  return iso(a, m, Math.min(dia, ultimoDia(a, m)))
}

export function somarDias(d: Iso, n: number): Iso {
  const { ano, mes, dia } = partes(d)
  const x = new Date(Date.UTC(ano, mes - 1, dia + n))
  return iso(x.getUTCFullYear(), x.getUTCMonth() + 1, x.getUTCDate())
}

export function inicioMes(d: Iso): Iso {
  const { ano, mes } = partes(d)
  return iso(ano, mes, 1)
}

export function fimMes(d: Iso): Iso {
  const { ano, mes } = partes(d)
  return iso(ano, mes, ultimoDia(ano, mes))
}

/** Dias de a até b (positivo se b é depois). */
export function diasEntre(a: Iso, b: Iso): number {
  const x = partes(a)
  const y = partes(b)
  return Math.round((Date.UTC(y.ano, y.mes - 1, y.dia) - Date.UTC(x.ano, x.mes - 1, x.dia)) / 86_400_000)
}

export function diaDaSemana(d: Iso): string {
  const { ano, mes, dia } = partes(d)
  return DIAS_SEMANA[new Date(Date.UTC(ano, mes - 1, dia)).getUTCDay()]
}

/** "10/12" */
export function dataCurta(d: Iso): string {
  const { mes, dia } = partes(d)
  return `${p2(dia)}/${p2(mes)}`
}

/** "10/12/2026" */
export function dataBr(d: Iso): string {
  const { ano, mes, dia } = partes(d)
  return `${p2(dia)}/${p2(mes)}/${ano}`
}

/** "dezembro de 2026" (ou "dez/26" no formato curto) */
export function nomeMes(d: Iso, curto = false): string {
  const { ano, mes } = partes(d)
  return curto ? `${MESES[mes - 1].slice(0, 3)}/${String(ano).slice(2)}` : `${MESES[mes - 1]} de ${ano}`
}

/** "Hoje", "Amanhã", "Ontem", "em 3 dias", "há 2 dias" */
export function quando(d: Iso, hoje: Iso = hojeBrasil()): string {
  const n = diasEntre(hoje, d)
  if (n === 0) return 'Hoje'
  if (n === 1) return 'Amanhã'
  if (n === -1) return 'Ontem'
  return n > 0 ? `em ${n} dias` : `há ${-n} dias`
}

/** Meses entre dois meses (ex.: dez/26 → mar/29 = 27). */
export function mesesEntre(a: Iso, b: Iso): number {
  const x = partes(a)
  const y = partes(b)
  return (y.ano - x.ano) * 12 + (y.mes - x.mes)
}
