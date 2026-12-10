import Link from 'next/link'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { atrasadas, parcelasDoMes } from '@/lib/db/leituras'
import { hojeBrasil, inicioMes, isoValido, nomeMes, somarMeses } from '@/lib/domain/datas'
import { Cabecalho } from '@/components/ui/Cabecalho'
import { Revelar } from '@/components/ui/Revelar'
import { Agenda } from '@/components/agenda/Agenda'

export const metadata = { title: 'Agenda · Connect Controle' }

export default async function AgendaPage({ searchParams }: { searchParams: Promise<{ mes?: string; dia?: string; ver?: string }> }) {
  const sp = await searchParams
  const hoje = hojeBrasil()
  const dia = isoValido(sp.dia) ? sp.dia : null
  const mes = isoValido(`${sp.mes}-01`) ? `${sp.mes}-01` : inicioMes(dia ?? hoje)
  const [parcelas, vencidas] = await Promise.all([parcelasDoMes(mes), atrasadas()])
  const doMesAtual = inicioMes(hoje) === mes
  const link = (n: number) => `/agenda?mes=${somarMeses(mes, n).slice(0, 7)}`
  const [nome, , ano] = nomeMes(mes).split(' ')

  return (
    <main className="pt-seguro pb-abas px-4">
      <Revelar>
        <Cabecalho
          titulo={<span className="capitalize">{nome} <span className="text-faint">{ano !== hoje.slice(0, 4) ? ano : ''}</span></span>}
          direita={
            <div className="flex items-center gap-1">
              {!doMesAtual && <Link href="/agenda" className="toque mr-1 rounded-full bg-primary-soft px-3 py-1.5 text-[14px] font-semibold text-primary-ink">Hoje</Link>}
              <Link href={link(-1)} aria-label="Mês anterior" className="toque grid size-9 place-items-center rounded-full bg-surface shadow-sombra"><ChevronLeft size={20} /></Link>
              <Link href={link(1)} aria-label="Próximo mês" className="toque grid size-9 place-items-center rounded-full bg-surface shadow-sombra"><ChevronRight size={20} /></Link>
            </div>
          }
        />
      </Revelar>
      <Agenda key={mes} mes={mes} hoje={hoje} parcelas={parcelas} atrasadas={doMesAtual || sp.ver === 'atrasadas' ? vencidas.filter((p) => p.vencimento < mes) : []} diaInicial={dia} focarAtrasadas={sp.ver === 'atrasadas'} />
    </main>
  )
}
