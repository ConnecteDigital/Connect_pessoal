/** Enquanto a tela carrega: esqueleto no formato do Início. */
export default function Carregando() {
  return (
    <main className="pt-seguro pb-abas px-4" aria-busy>
      <div className="esqueleto mt-5 h-4 w-32" />
      <div className="esqueleto mt-3 h-9 w-56" />
      <div className="esqueleto mt-8 h-12 w-48" />
      <div className="esqueleto mt-4 h-2.5 w-full rounded-full" />
      <div className="esqueleto mt-9 aspect-[1.586] w-full rounded-[22px]" />
      <div className="esqueleto mt-4 h-40 w-full rounded-[24px]" />
    </main>
  )
}
