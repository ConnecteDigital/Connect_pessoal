'use client'

import { useEffect, useRef } from 'react'
import { createPortal } from 'react-dom'
import { AnimatePresence, m, useDragControls, type PanInfo } from 'motion/react'
import { X } from 'lucide-react'
import { useMontado } from './useMontado'

/**
 * Painel que sobe de baixo (como as folhas do iOS). Arrasta para baixo
 * para fechar. O conteúdo rola por dentro; o rodapé (ação) fica fixo.
 */
export function Sheet({ aberto, aoFechar, titulo, children, rodape, alto = false }: {
  aberto: boolean
  aoFechar: () => void
  titulo?: React.ReactNode
  children: React.ReactNode
  rodape?: React.ReactNode
  /** ocupa quase a tela toda */
  alto?: boolean
}) {
  const montado = useMontado()
  const arrasto = useDragControls()
  const corpo = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!aberto) return
    const antes = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && aoFechar()
    window.addEventListener('keydown', esc)
    return () => {
      document.body.style.overflow = antes
      window.removeEventListener('keydown', esc)
    }
  }, [aberto, aoFechar])

  const soltou = (_: unknown, info: PanInfo) => {
    if (info.offset.y > 110 || info.velocity.y > 600) aoFechar()
  }

  if (!montado) return null
  return createPortal(
    <AnimatePresence>
      {aberto && (
        <div className="fixed inset-0 z-50" role="dialog" aria-modal>
          <m.div
            className="absolute inset-0 bg-black/40"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.25 }}
            onClick={aoFechar}
          />
          <m.div
            className={`absolute inset-x-0 bottom-0 mx-auto flex max-w-[520px] flex-col rounded-t-[30px] bg-bg shadow-flutua ${alto ? 'h-[94dvh]' : 'max-h-[92dvh]'}`}
            initial={{ y: '100%' }}
            animate={{ y: 0 }}
            exit={{ y: '100%' }}
            transition={{ type: 'spring', damping: 34, stiffness: 380, mass: 0.9 }}
            drag="y"
            dragListener={false}
            dragControls={arrasto}
            dragConstraints={{ top: 0, bottom: 0 }}
            dragElastic={{ top: 0, bottom: 0.7 }}
            onDragEnd={soltou}
          >
            <div
              className="flex shrink-0 cursor-grab touch-none flex-col items-center pt-2.5"
              onPointerDown={(e) => arrasto.start(e)}
            >
              <span className="h-[5px] w-9 rounded-full bg-line-strong" />
              {titulo !== undefined && (
                <div className="flex w-full items-center justify-between px-5 pb-2 pt-3">
                  <h2 className="text-[19px] font-semibold tracking-tight">{titulo}</h2>
                  <button onClick={aoFechar} className="toque grid size-8 place-items-center rounded-full bg-chip text-soft" aria-label="Fechar">
                    <X size={17} strokeWidth={2.4} />
                  </button>
                </div>
              )}
            </div>
            <div ref={corpo} className="sem-barra min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 pb-4">
              {children}
            </div>
            {rodape && <div className="pb-seguro shrink-0 border-t border-line bg-bg px-5 pt-3">{rodape}</div>}
          </m.div>
        </div>
      )}
    </AnimatePresence>,
    document.body,
  )
}
