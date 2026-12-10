'use client'

import { useEffect, useState } from 'react'
import { AnimatePresence, m } from 'motion/react'
import { Share, SquarePlus, X } from 'lucide-react'

/**
 * No Safari do iPhone, fora do app instalado: ensina a pôr na tela de início
 * (é assim que o app abre em tela cheia e recebe notificações).
 */
export function InstalarDica() {
  const [mostrar, setMostrar] = useState(false)

  useEffect(() => {
    const ios = /iphone|ipad|ipod/i.test(navigator.userAgent)
    const instalado = window.matchMedia('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone
    const dispensou = localStorage.getItem('dica-instalar') === 'nao'
    if (ios && !instalado && !dispensou) {
      const t = setTimeout(() => setMostrar(true), 2600)
      return () => clearTimeout(t)
    }
  }, [])

  const fechar = () => {
    localStorage.setItem('dica-instalar', 'nao')
    setMostrar(false)
  }

  return (
    <AnimatePresence>
      {mostrar && (
        <m.div
          initial={{ y: 40, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          exit={{ y: 40, opacity: 0 }}
          transition={{ type: 'spring', damping: 26, stiffness: 300 }}
          className="fixed inset-x-0 z-40 mx-auto max-w-[440px] px-4"
          style={{ bottom: 'calc(env(safe-area-inset-bottom) + 86px)' }}
        >
          <div className="vidro flex items-start gap-3 rounded-[22px] border border-[var(--vidro-borda)] p-4 shadow-flutua">
            <span className="grid size-10 shrink-0 place-items-center rounded-[12px] bg-primary text-white"><SquarePlus size={22} /></span>
            <div className="flex-1 text-[14px] leading-snug">
              <p className="font-semibold">Instale o app no iPhone</p>
              <p className="mt-0.5 text-soft">
                Toque em <Share size={14} className="inline -translate-y-0.5" /> <b className="font-semibold text-fg">Compartilhar</b> e
                depois em <b className="font-semibold text-fg">Adicionar à Tela de Início</b>.
              </p>
            </div>
            <button onClick={fechar} className="toque -mr-1 -mt-1 grid size-8 place-items-center rounded-full text-soft" aria-label="Fechar dica">
              <X size={18} />
            </button>
          </div>
        </m.div>
      )}
    </AnimatePresence>
  )
}
