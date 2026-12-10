import Image from 'next/image'

/** O símbolo da Connect (o círculo laranja com os arcos). */
export function Logo({ tamanho = 64, prioridade = false }: { tamanho?: number; prioridade?: boolean }) {
  return (
    <Image
      src="/logos/connect.png"
      alt="Connect"
      width={tamanho}
      height={tamanho}
      priority={prioridade}
      className="rounded-full drop-shadow-[0_8px_28px_rgba(249,115,22,0.35)]"
      draggable={false}
    />
  )
}
