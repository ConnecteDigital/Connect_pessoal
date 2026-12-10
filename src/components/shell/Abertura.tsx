'use client'

import { useEffect, useRef, useState } from 'react'
import { AnimatePresence, m, useReducedMotion } from 'motion/react'

/**
 * Abertura do app (uma vez por sessão): o anel laranja do "C" se desenha,
 * acende, o nome aparece e a tela sobe revelando o Início.
 * Toque em qualquer lugar pula.
 */
export function Abertura({ aoTerminar }: { aoTerminar: () => void }) {
  const parado = useReducedMotion()
  const [visivel, setVisivel] = useState(true)
  const fim = useRef(aoTerminar)
  const curta = useRef(parado)

  // roda uma vez só (a abertura não pode recomeçar quando o app re-renderiza)
  const jaVista = useRef<boolean | null>(null)
  useEffect(() => {
    // decide uma vez só (o efeito pode rodar 2x em desenvolvimento)
    if (jaVista.current === null) jaVista.current = sessionStorage.getItem('abertura') === '1'
    if (jaVista.current) {
      // já vista: o CSS (html[data-intro=visto]) esconde; só libera as telas
      fim.current()
      return
    }
    sessionStorage.setItem('abertura', '1')
    const t = setTimeout(() => setVisivel(false), curta.current ? 400 : 1750)
    return () => clearTimeout(t)
  }, [])

  return (
    <AnimatePresence onExitComplete={() => fim.current()}>
      {visivel && (
        <m.div
          className="abertura fixed inset-0 z-[70] grid place-items-center bg-[#0a0908]"
          onClick={() => setVisivel(false)}
          exit={{ y: '-100%', transition: { duration: 0.62, ease: [0.32, 0.72, 0, 1] } }}
          aria-hidden
        >
          {/* brilho laranja que acende atrás do anel */}
          <m.div
            className="absolute size-[420px] rounded-full"
            style={{ background: 'radial-gradient(closest-side, rgba(249,115,22,0.32), transparent)' }}
            initial={{ opacity: 0, scale: 0.4 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ delay: 0.75, duration: 0.9, ease: [0.16, 1, 0.3, 1] }}
          />
          <div className="relative flex flex-col items-center">
            <svg width="104" height="104" viewBox="0 0 104 104" fill="none">
              <circle cx="52" cy="52" r="40" stroke="rgba(255,255,255,0.08)" strokeWidth="9" />
              <m.circle
                cx="52" cy="52" r="40"
                stroke="#f97316" strokeWidth="9" strokeLinecap="round"
                transform="rotate(48 52 52)"
                initial={{ pathLength: 0 }}
                animate={{ pathLength: 0.78 }}
                transition={{ duration: 0.95, ease: [0.65, 0, 0.35, 1], delay: 0.1 }}
              />
              {/* ponto no fim do traço: o "pago" */}
              <m.circle
                cx={52 + 40 * Math.cos((48 * Math.PI) / 180)}
                cy={52 + 40 * Math.sin((48 * Math.PI) / 180)}
                r="7.5" fill="#ffffff"
                initial={{ scale: 0, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                transition={{ delay: 1.0, type: 'spring', damping: 12, stiffness: 400 }}
              />
            </svg>
            <m.div
              className="mt-6 text-center"
              initial={{ opacity: 0, y: 12, filter: 'blur(6px)' }}
              animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
              transition={{ delay: 0.55, duration: 0.7, ease: [0.16, 1, 0.3, 1] }}
            >
              <p className="text-[26px] font-semibold tracking-[-0.03em] text-white">Connect <span className="font-normal text-white/55">Controle</span></p>
              <p className="mt-1 text-[13px] font-medium uppercase tracking-[0.22em] text-white/35">suas contas em dia</p>
            </m.div>
          </div>
        </m.div>
      )}
    </AnimatePresence>
  )
}
