import type { Metadata } from 'next'
import { Logo } from '@/components/marca/Logo'
import { Formulario } from './Formulario'

export const metadata: Metadata = { title: 'Entrar · Connect Controle' }

export default async function Login({ searchParams }: { searchParams: Promise<{ erro?: string }> }) {
  const { erro } = await searchParams
  return (
    <main className="pt-seguro pb-seguro relative flex min-h-dvh flex-col overflow-hidden bg-[#0a0908] px-6 text-white">
      <div aria-hidden className="pointer-events-none absolute left-1/2 top-[18%] size-[520px] -translate-x-1/2 rounded-full" style={{ background: 'radial-gradient(closest-side, rgba(249,115,22,0.22), transparent)' }} />
      <div className="relative mx-auto flex w-full max-w-[400px] flex-1 flex-col justify-center">
        <div className="mb-10 flex flex-col items-center text-center">
          <Logo tamanho={76} prioridade />
          <h1 className="mt-6 text-[30px] font-semibold tracking-[-0.03em]">Connect <span className="font-normal text-white/55">Controle</span></h1>
          <p className="mt-1.5 text-[15px] text-white/50">Contas, cartões e parcelas em um lugar só.</p>
        </div>
        <Formulario erroLink={erro === 'link'} />
      </div>
      <p className="relative pb-2 text-center text-[12px] text-white/30">Connect Digital</p>
    </main>
  )
}
