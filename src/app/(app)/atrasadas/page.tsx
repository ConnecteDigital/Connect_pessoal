import { atrasadas } from '@/lib/db/leituras'
import { hojeBrasil } from '@/lib/domain/datas'
import { Cabecalho } from '@/components/ui/Cabecalho'
import { Revelar } from '@/components/ui/Revelar'
import { Atrasadas } from '@/components/atrasadas/Atrasadas'

export const metadata = { title: 'Atrasadas · Connect Controle' }

export default async function AtrasadasPage() {
  const todas = await atrasadas()
  return (
    <main className="pt-seguro pb-abas px-4">
      <Revelar>
        <Cabecalho voltar={{ href: '/', rotulo: 'Início' }} titulo="Atrasadas" />
      </Revelar>
      <Atrasadas
        hoje={hojeBrasil()}
        contas={todas.filter((p) => p.natureza === 'saida')}
        entradas={todas.filter((p) => p.natureza === 'entrada')}
      />
    </main>
  )
}
