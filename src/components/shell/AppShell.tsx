'use client'

import { createContext, useCallback, useContext, useEffect, useState } from 'react'
import { LazyMotion, MotionConfig, domMax } from 'motion/react'
import { ToastProvider } from '@/components/ui/Toast'
import { TabBar } from './TabBar'
import { Abertura } from './Abertura'
import { InstalarDica } from './InstalarDica'
import { Lancar, type DadosLancar, type PresetLancar } from '@/components/lancar/Lancar'

interface AppCtx {
  /** abre o "Lançar" (opcionalmente já preenchido) */
  abrirLancar: (preset?: PresetLancar) => void
  /** a abertura terminou: as telas podem fazer a animação de entrada */
  pronto: boolean
}
const Ctx = createContext<AppCtx>({ abrirLancar: () => {}, pronto: true })
export const useApp = () => useContext(Ctx)

export function AppShell({ children, dados }: { children: React.ReactNode; dados: DadosLancar }) {
  const [pronto, setPronto] = useState(false)
  const [lancar, setLancar] = useState<{ aberto: boolean; preset?: PresetLancar }>({ aberto: false })
  const abrirLancar = useCallback((preset?: PresetLancar) => setLancar({ aberto: true, preset }), [])
  const fecharLancar = useCallback(() => setLancar((l) => ({ ...l, aberto: false })), [])

  // registra o service worker (notificações)
  useEffect(() => {
    if ('serviceWorker' in navigator) navigator.serviceWorker.register('/sw.js').catch(() => {})
  }, [])

  return (
    <LazyMotion features={domMax} strict>
      <MotionConfig reducedMotion="user">
        <ToastProvider>
          <Ctx.Provider value={{ abrirLancar, pronto }}>
            <div className="mx-auto min-h-dvh max-w-[520px]">{children}</div>
            <TabBar aoLancar={() => abrirLancar()} />
            <InstalarDica />
            <Lancar aberto={lancar.aberto} preset={lancar.preset} aoFechar={fecharLancar} dados={dados} />
            <Abertura aoTerminar={() => setPronto(true)} />
          </Ctx.Provider>
        </ToastProvider>
      </MotionConfig>
    </LazyMotion>
  )
}
