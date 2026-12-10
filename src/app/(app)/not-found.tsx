import Link from 'next/link'

export default function NaoAchou() {
  return (
    <main className="pt-seguro grid min-h-[70dvh] place-items-center px-6 text-center">
      <div>
        <p className="text-[22px] font-bold tracking-tight">Não encontrei isso</p>
        <p className="mt-1 text-[15px] text-soft">Pode ter sido apagado.</p>
        <Link href="/" className="toque mt-5 inline-block rounded-full bg-ink px-5 py-2.5 text-[15px] font-semibold text-on-ink">Voltar ao início</Link>
      </div>
    </main>
  )
}
