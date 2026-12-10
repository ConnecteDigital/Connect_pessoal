'use client'

import { createContext, useCallback, useContext, useRef, useState } from 'react'
import { AnimatePresence, m } from 'motion/react'
import { CircleCheck, TriangleAlert } from 'lucide-react'

type Tipo = 'ok' | 'erro'
interface Aviso { id: number; texto: string; tipo: Tipo; acao?: { rotulo: string; fazer: () => void } }

const Ctx = createContext<(texto: string, tipo?: Tipo, acao?: Aviso['acao']) => void>(() => {})
export const useToast = () => useContext(Ctx)

/** Aviso curto que desce do topo ("Conta paga", com "Desfazer" opcional). */
export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [aviso, setAviso] = useState<Aviso | null>(null)
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined)
  const mostrar = useCallback((texto: string, tipo: Tipo = 'ok', acao?: Aviso['acao']) => {
    clearTimeout(timer.current)
    setAviso({ id: Date.now(), texto, tipo, acao })
    timer.current = setTimeout(() => setAviso(null), acao ? 4500 : 2600)
  }, [])

  return (
    <Ctx.Provider value={mostrar}>
      {children}
      <div className="pointer-events-none fixed inset-x-0 top-0 z-[60] flex justify-center px-4 pt-seguro">
        <AnimatePresence>
          {aviso && (
            <m.div
              key={aviso.id}
              role="status"
              initial={{ y: -80, opacity: 0, scale: 0.9 }}
              animate={{ y: 4, opacity: 1, scale: 1 }}
              exit={{ y: -60, opacity: 0, scale: 0.95 }}
              transition={{ type: 'spring', damping: 26, stiffness: 420 }}
              className="vidro pointer-events-auto flex min-h-12 max-w-[92vw] items-center gap-2.5 rounded-full py-2 pl-3.5 pr-2 shadow-flutua"
            >
              {aviso.tipo === 'ok'
                ? <CircleCheck size={20} className="shrink-0 text-positive" />
                : <TriangleAlert size={20} className="shrink-0 text-negative" />}
              <span className="text-[15px] font-medium">{aviso.texto}</span>
              {aviso.acao ? (
                <button
                  className="toque ml-1 rounded-full bg-chip px-3.5 py-1.5 text-[14px] font-semibold text-primary-ink"
                  onClick={() => { aviso.acao!.fazer(); setAviso(null) }}
                >
                  {aviso.acao.rotulo}
                </button>
              ) : <span className="w-1.5" />}
            </m.div>
          )}
        </AnimatePresence>
      </div>
    </Ctx.Provider>
  )
}
