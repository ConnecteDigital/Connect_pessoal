'use client'

import { useActionState, useEffect, useState, useTransition } from 'react'
import Link from 'next/link'
import { AnimatePresence, m } from 'motion/react'
import { Check, ChevronRight, LogOut, Plus, Settings, X } from 'lucide-react'
import type { ContaNoAparelho } from '@/lib/contas'
import { adicionarConta, esquecerConta, sairDaConta, trocarConta } from '@/app/actions/contas'
import { Sheet } from '@/components/ui/Sheet'
import { Avatar } from '@/components/ui/Avatar'
import { useToast } from '@/components/ui/Toast'

export type ContaAberta = ContaNoAparelho

const titulo = (c: ContaNoAparelho) => c.apelido || c.nome || c.email.split('@')[0]

/**
 * Contas neste iPhone (igual Instagram): toca numa para trocar sem senha;
 * "Adicionar conta" entra em outra sem sair desta.
 */
export function Contas({ aberto, aoFechar, atual, outras }: {
  aberto: boolean
  aoFechar: () => void
  atual: ContaAberta
  outras: ContaNoAparelho[]
}) {
  const toast = useToast()
  const [adicionando, setAdicionando] = useState(false)
  const [editando, setEditando] = useState(false)
  const [trocandoPara, setTrocandoPara] = useState<ContaNoAparelho | null>(null)
  const [, start] = useTransition()

  const trocar = (c: ContaNoAparelho) => {
    setTrocandoPara(c)
    start(async () => {
      const r = await trocarConta(c.id)
      if (!r.ok) {
        setTrocandoPara(null)
        toast(r.erro, 'erro')
        return
      }
      // recarrega tudo já na outra conta
      window.location.replace('/')
    })
  }

  const esquecer = (c: ContaNoAparelho) => start(async () => {
    const r = await esquecerConta(c.id)
    if (!r.ok) toast(r.erro, 'erro')
    else toast(`${titulo(c)} saiu deste iPhone`)
  })

  const fechar = () => { setAdicionando(false); setEditando(false); aoFechar() }

  return (
    <>
      <Sheet aberto={aberto} aoFechar={fechar} titulo="Contas">
        <div className="folha divide-y divide-line overflow-hidden">
          <div className="flex items-center gap-3 px-4 py-3">
            <span className="relative">
              <Avatar id={atual.id} nome={titulo(atual)} tamanho={46} />
              <span className="absolute -bottom-0.5 -right-0.5 grid size-[18px] place-items-center rounded-full bg-positive text-white ring-2 ring-surface"><Check size={11} strokeWidth={3.4} /></span>
            </span>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-[16px] font-semibold">{titulo(atual)}</span>
              <span className="block truncate text-[13px] text-soft">{atual.email}</span>
            </span>
            <span className="text-[13px] font-medium text-positive">aberta</span>
          </div>

          <AnimatePresence initial={false}>
            {outras.map((c) => (
              <m.div key={c.id} layout exit={{ opacity: 0, height: 0 }} className="flex items-center">
                <button onClick={() => !editando && trocar(c)} className="toque flex min-w-0 flex-1 items-center gap-3 px-4 py-3 text-left">
                  <Avatar id={c.id} nome={titulo(c)} tamanho={46} />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[16px] font-semibold">{titulo(c)}</span>
                    <span className="block truncate text-[13px] text-soft">{c.email}</span>
                  </span>
                  {!editando && <ChevronRight size={18} className="text-faint" />}
                </button>
                {editando && (
                  <button onClick={() => esquecer(c)} className="toque mr-4 rounded-full bg-negative-soft px-3 py-1.5 text-[13px] font-semibold text-negative">Tirar</button>
                )}
              </m.div>
            ))}
          </AnimatePresence>

          {!adicionando ? (
            <button onClick={() => setAdicionando(true)} className="toque flex w-full items-center gap-3 px-4 py-3 text-left">
              <span className="grid size-[46px] place-items-center rounded-full border-2 border-dashed border-line-strong text-soft"><Plus size={20} /></span>
              <span className="text-[16px] font-semibold text-primary-ink">Adicionar conta</span>
            </button>
          ) : (
            <NovaConta aoCancelar={() => setAdicionando(false)} />
          )}
        </div>

        <p className="mt-2 px-1 text-[13px] text-soft">
          {outras.length
            ? 'Toque numa conta para trocar, sem precisar da senha.'
            : 'Ex.: uma conta só sua e outra da família. Cada uma com e-mail e senha próprios; aqui você troca com um toque.'}
        </p>
        {outras.length > 0 && (
          <button onClick={() => setEditando(!editando)} className="toque mt-1 px-1 text-[14px] font-medium text-primary-ink">
            {editando ? 'Pronto' : 'Tirar conta deste iPhone'}
          </button>
        )}

        <div className="folha mt-5 divide-y divide-line overflow-hidden">
          <Link href="/ajustes" onClick={fechar} className="toque flex h-[52px] items-center gap-3 px-4 text-[16px]">
            <Settings size={19} className="text-soft" /> <span className="flex-1">Ajustes</span> <ChevronRight size={18} className="text-faint" />
          </Link>
          <form action={sairDaConta}>
            <button className="toque flex h-[52px] w-full items-center gap-3 px-4 text-[16px] text-negative">
              <LogOut size={19} /> Sair de {titulo(atual)}
            </button>
          </form>
        </div>
        <div className="h-4" />
      </Sheet>

      {/* trocando: a bolinha da outra conta cresce e a tela recarrega nela */}
      <AnimatePresence>
        {trocandoPara && (
          <m.div className="fixed inset-0 z-[80] grid place-items-center bg-bg" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
            <div className="flex flex-col items-center">
              <m.div initial={{ scale: 0.4, y: 40 }} animate={{ scale: 1, y: 0 }} transition={{ type: 'spring', damping: 16, stiffness: 220 }}>
                <Avatar id={trocandoPara.id} nome={titulo(trocandoPara)} tamanho={96} className="shadow-flutua" />
              </m.div>
              <m.p initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.15 }} className="mt-5 text-[22px] font-semibold tracking-tight">
                {titulo(trocandoPara)}
              </m.p>
              <m.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.3 }} className="mt-1 text-[15px] text-soft">abrindo…</m.p>
            </div>
          </m.div>
        )}
      </AnimatePresence>
    </>
  )
}

function NovaConta({ aoCancelar }: { aoCancelar: () => void }) {
  const [r, enviar, enviando] = useActionState(adicionarConta, null)
  useEffect(() => {
    if (r?.ok) window.location.replace('/')
  }, [r])
  const campo = 'h-12 w-full rounded-[12px] bg-chip px-3.5 text-[16px] outline-none placeholder:text-faint'
  return (
    <form action={enviar} className="space-y-2 px-4 py-3.5">
      <div className="mb-1 flex items-center justify-between">
        <span className="text-[15px] font-semibold">Entrar em outra conta</span>
        <button type="button" onClick={aoCancelar} aria-label="Cancelar" className="toque grid size-7 place-items-center rounded-full bg-chip text-soft"><X size={15} /></button>
      </div>
      <input name="email" type="email" inputMode="email" autoComplete="username" placeholder="E-mail" required className={campo} />
      <input name="senha" type="password" autoComplete="current-password" placeholder="Senha" required className={campo} />
      {r && !r.ok && <p className="text-[14px] text-negative">{r.erro}</p>}
      <button disabled={enviando || r?.ok} className="toque h-12 w-full rounded-[12px] bg-primary text-[16px] font-semibold text-on-primary disabled:opacity-60">
        {enviando || r?.ok ? 'Entrando…' : 'Entrar'}
      </button>
      <p className="pt-1 text-[12.5px] text-soft">A conta aberta agora continua salva aqui.</p>
    </form>
  )
}
