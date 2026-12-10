'use client'

import { m } from 'motion/react'
import { useApp } from '@/components/shell/AppShell'

/** Entra subindo de leve, em sequência (ordem), quando a abertura termina. */
export function Revelar({ ordem = 0, children, className = '' }: { ordem?: number; children: React.ReactNode; className?: string }) {
  const { pronto } = useApp()
  return (
    <m.div
      className={className}
      initial={{ opacity: 0, y: 26 }}
      animate={pronto ? { opacity: 1, y: 0 } : undefined}
      transition={{ type: 'spring', damping: 26, stiffness: 190, delay: 0.08 + ordem * 0.07 }}
    >
      {children}
    </m.div>
  )
}
