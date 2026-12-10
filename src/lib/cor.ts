/** Utilidades de cor para os cartões (gradiente e texto legível). */

function rgb(hex: string): [number, number, number] {
  const h = hex.replace('#', '')
  const n = parseInt(h.length === 3 ? h.split('').map((c) => c + c).join('') : h, 16)
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255]
}

export function misturar(hex: string, com: string, t: number): string {
  const a = rgb(hex)
  const b = rgb(com)
  return '#' + a.map((v, i) => Math.round(v + (b[i] - v) * t).toString(16).padStart(2, '0')).join('')
}

/** Cor clara? (para escolher texto preto ou branco) */
export function clara(hex: string): boolean {
  const [r, g, b] = rgb(hex).map((v) => {
    const c = v / 255
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.45
}

/** Cores para escolher no cadastro do cartão. */
export const CORES_CARTAO = ['#141210', '#3f3a36', '#6d28d9', '#1d4ed8', '#0f766e', '#15803d', '#f97316', '#be123c', '#b45309', '#c0c0c8']
