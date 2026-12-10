/** Bolinha da conta: inicial do nome numa cor fixa por conta. */
const CORES = ['#f97316', '#6d28d9', '#0f766e', '#1d4ed8', '#be123c', '#b45309', '#15803d', '#4f46e5']

export function corDaConta(id: string) {
  let h = 0
  for (const ch of id) h = (h * 31 + ch.charCodeAt(0)) >>> 0
  return CORES[h % CORES.length]
}

export function Avatar({ id, nome, tamanho = 40, className = '' }: { id: string; nome: string; tamanho?: number; className?: string }) {
  const cor = corDaConta(id)
  return (
    <span
      className={`grid shrink-0 place-items-center rounded-full font-semibold text-white ${className}`}
      style={{ width: tamanho, height: tamanho, fontSize: tamanho * 0.42, background: `linear-gradient(140deg, ${cor}, ${cor}cc)` }}
      aria-hidden
    >
      {(nome.trim() || '?').charAt(0).toUpperCase()}
    </span>
  )
}
