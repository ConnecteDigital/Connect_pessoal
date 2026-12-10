'use client'

import { createContext, useCallback, useContext, useEffect, useState } from 'react'
import { LazyMotion, MotionConfig, domMax } from 'motion/react'
import { ToastProvider } from '@/components/ui/Toast'
import { TabBar } from './TabBar'
import { Abertura } from './Abertura'
import { InstalarDica } from './InstalarDica'
import { Lancar, type DadosLancar, type PresetLancar } from '@/components/lancar/Lancar'
import { Contas, type ContaAberta } from './Contas'
import type { ContaNoAparelho } from '@/lib/contas'

interface AppCtx {
  /** abre o "Lançar" (opcionalmente já preenchido) */
  abrirLancar: (preset?: PresetLancar) => void
  /** a abertura terminou: as telas podem fazer a animação de entrada */
  pronto: boolean
  /** troca de conta (bolinha do topo) */
  abrirContas: () => void
  conta: ContaAberta | null
  outras: ContaNoAparelho[]
}
const Ctx = createContext<AppCtx>({ abrirLancar: () => {}, pronto: true, abrirContas: () => {}, conta: null, outras: [] })
export const useApp = () => useContext(Ctx)

export function AppShell({ children, dados, conta, outras }: {
  children: React.ReactNode
  dados: DadosLancar
  conta: ContaAberta
  outras: ContaNoAparelho[]
}) {
  const [pronto, setPronto] = useState(false)
  const [contas, setContas] = useState(false)
  const abrirContas = useCallback(() => setContas(true), [])
  const fecharContas = useCallback(() => setContas(false), [])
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
          <Ctx.Provider value={{ abrirLancar, pronto, abrirContas, conta, outras }}>
            <div className="mx-auto min-h-dvh max-w-[520px]">{children}</div>
            <TabBar aoLancar={() => abrirLancar()} />
            <InstalarDica />
            <Lancar aberto={lancar.aberto} preset={lancar.preset} aoFechar={fecharLancar} dados={dados} />
            <Contas aberto={contas} aoFechar={fecharContas} atual={conta} outras={outras} />
            <Abertura aoTerminar={() => setPronto(true)} />
          </Ctx.Provider>
        </ToastProvider>
      </MotionConfig>
    </LazyMotion>
  )
}
