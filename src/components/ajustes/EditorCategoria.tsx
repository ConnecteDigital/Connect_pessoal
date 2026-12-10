'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import type { Categoria } from '@/lib/types'
import { arquivarCategoria, salvarCategoria } from '@/app/actions/cadastros'
import { Sheet } from '@/components/ui/Sheet'
import { useToast } from '@/components/ui/Toast'
import { ICONES, IconeCategoria } from '@/components/ui/IconeCategoria'

const CORES = ['#f97316', '#e11d48', '#db2777', '#9333ea', '#4f46e5', '#0284c7', '#0891b2', '#059669', '#65a30d', '#ca8a04', '#b45309', '#57534e']

export function EditorCategoria({ alvo, aoFechar }: { alvo: Categoria | 'saida' | 'entrada' | null; aoFechar: () => void }) {
  const chave = alvo == null ? '' : typeof alvo === 'string' ? alvo : alvo.id
  return (
    <Sheet aberto={!!alvo} aoFechar={aoFechar} titulo={typeof alvo === 'string' ? 'Nova categoria' : 'Categoria'}>
      {alvo && <Formulario key={chave} alvo={alvo} aoFechar={aoFechar} />}
    </Sheet>
  )
}

function Formulario({ alvo, aoFechar }: { alvo: Categoria | 'saida' | 'entrada'; aoFechar: () => void }) {
  const router = useRouter()
  const toast = useToast()
  const [enviando, start] = useTransition()
  const existente = typeof alvo === 'string' ? null : alvo
  const [nome, setNome] = useState(existente?.nome ?? '')
  const [icone, setIcone] = useState(existente?.icone ?? 'tag')
  const [cor, setCor] = useState(existente?.cor ?? CORES[0])

  const salvar = () => start(async () => {
    const r = await salvarCategoria({ id: existente?.id, nome, natureza: existente ? undefined : (alvo as 'saida' | 'entrada'), icone, cor })
    if (!r.ok) return toast(r.erro, 'erro')
    toast('Categoria salva')
    aoFechar()
    router.refresh()
  })
  const arquivar = () => start(async () => {
    if (!existente) return
    const r = await arquivarCategoria(existente.id, !existente.arquivada)
    if (!r.ok) return toast(r.erro, 'erro')
    toast(existente.arquivada ? 'Categoria de volta' : 'Categoria escondida')
    aoFechar()
    router.refresh()
  })

  return (
    <div className="pb-4">
      <div className="flex items-center gap-3 pt-1">
        <IconeCategoria icone={icone} cor={cor} tamanho={52} />
        <input value={nome} onChange={(e) => setNome(e.target.value)} maxLength={40} placeholder="Nome" className="h-12 flex-1 rounded-[14px] bg-surface px-4 text-[17px] font-medium outline-none" />
      </div>
      <div className="mt-4 flex flex-wrap gap-2.5">
        {CORES.map((c) => (
          <button key={c} onClick={() => setCor(c)} aria-label={`Cor ${c}`} className="toque size-8 rounded-full" style={{ background: c, boxShadow: cor === c ? `0 0 0 3px var(--background), 0 0 0 5px ${c}` : undefined }} />
        ))}
      </div>
      <div className="folha mt-4 grid grid-cols-6 gap-2 p-3">
        {Object.keys(ICONES).map((i) => (
          <button key={i} onClick={() => setIcone(i)} className={`toque grid place-items-center rounded-[12px] p-1 ${icone === i ? 'bg-chip' : ''}`}>
            <IconeCategoria icone={i} cor={icone === i ? cor : '#a8a29e'} tamanho={36} />
          </button>
        ))}
      </div>
      <button disabled={enviando} onClick={salvar} className="toque mt-5 h-[52px] w-full rounded-[16px] bg-primary text-[17px] font-semibold text-on-primary disabled:opacity-60">
        {enviando ? 'Salvando…' : 'Salvar'}
      </button>
      {existente && (
        <button disabled={enviando} onClick={arquivar} className="toque mt-1 h-[46px] w-full text-[15px] font-medium text-soft">
          {existente.arquivada ? 'Mostrar de novo' : 'Esconder categoria'}
        </button>
      )}
    </div>
  )
}
