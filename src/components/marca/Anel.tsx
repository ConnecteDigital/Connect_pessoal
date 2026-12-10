/** O símbolo: anel laranja quase fechado + o ponto branco ("pago"). */
export function Anel({ tamanho = 64, fundo = 'rgba(255,255,255,0.08)' }: { tamanho?: number; fundo?: string }) {
  const a = (48 * Math.PI) / 180
  return (
    <svg width={tamanho} height={tamanho} viewBox="0 0 104 104" fill="none" aria-hidden>
      <circle cx="52" cy="52" r="40" stroke={fundo} strokeWidth="9" />
      <circle cx="52" cy="52" r="40" stroke="#f97316" strokeWidth="9" strokeLinecap="round" strokeDasharray={`${2 * Math.PI * 40 * 0.78} 999`} transform="rotate(48 52 52)" />
      <circle cx={52 + 40 * Math.cos(a)} cy={52 + 40 * Math.sin(a)} r="7.5" fill="#ffffff" />
    </svg>
  )
}
