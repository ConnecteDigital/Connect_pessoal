'use client'

import { useApp } from '@/components/shell/AppShell'
import { Avatar } from '@/components/ui/Avatar'

/** A bolinha da conta no topo: abre a troca de contas. Com mais de uma conta no aparelho, mostra a de trás. */
export function BotaoConta() {
  const { abrirContas, conta, outras } = useApp()
  if (!conta) return null
  const nome = conta.apelido || conta.nome || conta.email
  const outra = outras[0]
  return (
    <button onClick={abrirContas} aria-label="Trocar de conta" className="toque relative grid size-10 place-items-center">
      {outra && (
        <span className="absolute -right-1 -top-1 opacity-90">
          <Avatar id={outra.id} nome={outra.apelido || outra.nome || outra.email} tamanho={20} className="ring-2 ring-bg" />
        </span>
      )}
      <Avatar id={conta.id} nome={nome} tamanho={40} className="ring-2 ring-bg" />
    </button>
  )
}
