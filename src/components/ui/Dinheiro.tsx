'use client'

import { useEffect, useRef, useState } from 'react'
import { animate, useReducedMotion } from 'motion/react'
import { reais } from '@/lib/domain/dinheiro'

/**
 * Valor em reais no estilo do iPhone: "R$" pequeno, centavos menores,
 * SF Pro Rounded. Com `contar`, o número sobe de 0 (ou do valor anterior)
 * até o valor novo.
 */
export function Dinheiro({ valor, contar = false, pausado = false, atraso = 0, sinal, className = '', centavos = true }: {
  valor: number | string | null | undefined
  contar?: boolean
  /** com `contar`: fica em zero até liberar (ex.: esperando a abertura) */
  pausado?: boolean
  atraso?: number
  sinal?: '+' | '-'
  className?: string
  centavos?: boolean
}) {
  const alvo = Number(valor) || 0
  const parado = useReducedMotion()
  const anima = contar && !parado
  const [atual, setAtual] = useState(0)
  const anterior = useRef(0)

  useEffect(() => {
    if (!anima || pausado) return
    const c = animate(anterior.current, alvo, {
      duration: 1.1,
      delay: atraso,
      ease: [0.16, 1, 0.3, 1],
      onUpdate: (v) => setAtual(v),
    })
    anterior.current = alvo
    return () => c.stop()
  }, [alvo, anima, pausado, atraso])

  const mostrado = !anima ? alvo : pausado ? 0 : atual
  const texto = reais(Math.abs(mostrado))
  const [inteiro, cent] = texto.replace('R$ ', '').split(',')
  const negativo = mostrado < 0 && !sinal
  return (
    <span className={`num whitespace-nowrap ${className}`} aria-label={`${sinal === '-' || negativo ? 'menos ' : ''}${reais(Math.abs(alvo))}`}>
      {sinal && <span className="mr-[0.08em]">{sinal === '-' ? '−' : '+'}</span>}
      {negativo && <span className="mr-[0.08em]">−</span>}
      <span className="mr-[0.18em] text-[0.58em] font-semibold opacity-55">R$</span>
      {inteiro}
      {centavos && <span className="text-[0.62em] opacity-70">,{cent}</span>}
    </span>
  )
}
