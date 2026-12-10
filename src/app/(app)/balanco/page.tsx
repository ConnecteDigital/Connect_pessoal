import Link from 'next/link'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { carregarBalanco } from '@/lib/db/leituras'
import { fimMes, hojeBrasil, inicioMes, isoValido, nomeMes, somarMeses } from '@/lib/domain/datas'
import { Cabecalho } from '@/components/ui/Cabecalho'
import { Balanco } from '@/components/balanco/Balanco'

export const metadata = { title: 'Balanço · Connect Controle' }

export default async function BalancoPage({ searchParams }: { searchParams: Promise<{ mes?: string }> }) {
  const { mes: q } = await searchParams
  const hoje = hojeBrasil()
  const mes = isoValido(`${q}-01`) ? `${q}-01` : inicioMes(hoje)
  // balanço vai até o fim do mês escolhido
  const d = await carregarBalanco(fimMes(mes), 6)
  const link = (n: number) => `/balanco?mes=${somarMeses(mes, n).slice(0, 7)}`
  const futuro = mes > inicioMes(hoje)

  return (
    <main className="pt-seguro pb-abas px-4">
      <Cabecalho
        titulo="Balanço"
        sub={`${nomeMes(mes).charAt(0).toUpperCase()}${nomeMes(mes).slice(1)}${futuro ? ' · previsão' : ''}`}
        direita={
          <div className="flex items-center gap-1">
            <Link href={link(-1)} replace aria-label="Mês anterior" className="toque grid size-9 place-items-center rounded-full bg-surface shadow-sombra"><ChevronLeft size={20} /></Link>
            <Link href={link(1)} replace aria-label="Próximo mês" className="toque grid size-9 place-items-center rounded-full bg-surface shadow-sombra"><ChevronRight size={20} /></Link>
          </div>
        }
      />
      <Balanco key={mes} mes={mes} dados={d} />
    </main>
  )
}
