'use client'

import { useEffect, useEffectEvent, useRef, useState } from 'react'
import { AnimatePresence, m, useSpring, useTransform } from 'motion/react'
import { ArrowUp, Keyboard, Square } from 'lucide-react'
import type { NovoLancamento } from '@/lib/domain/lancamento'
import { useToast } from '@/components/ui/Toast'
import { useGravador } from './useGravador'

const EXEMPLOS = [
  '“Gastei 100 de gasolina no cartão Inter”',
  '“Comprei uma TV de 2.400 em 10 vezes no Nubank”',
  '“Conta de luz 210, vence todo dia 15”',
  '“Recebi 450 de um serviço no Pix”',
]

type Estado = 'gravando' | 'escrevendo' | 'entendendo'

/**
 * Tela de falar: uma bolha laranja que respira com a voz. Ao parar, manda o
 * áudio para a IA e devolve o que ela entendeu (para conferir).
 */
export function Gravacao({ aoCancelar, aoEntender }: {
  aoCancelar: () => void
  aoEntender: (l: NovoLancamento[], resumo: string | null) => void
}) {
  const toast = useToast()
  const g = useGravador()
  const [estado, setEstado] = useState<Estado>('gravando')
  const [texto, setTexto] = useState('')
  const [exemplo, setExemplo] = useState(0)
  const iniciou = useRef(false)
  const comecar = useEffectEvent(() => {
    g.iniciar().then((erro) => {
      if (erro) {
        toast(erro, 'erro')
        setEstado('escrevendo')
      }
    })
  })

  // começa a gravar assim que abre
  useEffect(() => {
    if (iniciou.current) return
    iniciou.current = true
    comecar()
  }, [])

  useEffect(() => {
    const t = setInterval(() => setExemplo((e) => (e + 1) % EXEMPLOS.length), 3200)
    return () => clearInterval(t)
  }, [])

  const enviar = async (fd: FormData) => {
    setEstado('entendendo')
    try {
      const r = await fetch('/api/ia/lancamento', { method: 'POST', body: fd })
      const j = (await r.json()) as { ok: boolean; erro?: string; lancamentos?: NovoLancamento[]; resumo?: string | null }
      if (!j.ok || !j.lancamentos?.length) throw new Error(j.erro || 'Não entendi. Tente de novo.')
      aoEntender(j.lancamentos, j.resumo ?? null)
    } catch (e) {
      toast(e instanceof Error && e.message !== 'Failed to fetch' ? e.message : 'Sem internet. Tente de novo.', 'erro')
      setEstado('escrevendo')
    }
  }

  const parar = async () => {
    const audio = await g.parar()
    if (!audio || audio.size < 1500) {
      toast('Não ouvi nada. Fale mais perto do microfone.', 'erro')
      setEstado('escrevendo')
      return
    }
    const fd = new FormData()
    const ext = audio.type.includes('mp4') ? 'm4a' : audio.type.includes('ogg') ? 'ogg' : 'webm'
    fd.append('audio', audio, `lancamento.${ext}`)
    enviar(fd)
  }

  const enviarTexto = () => {
    if (texto.trim().length < 3) return
    const fd = new FormData()
    fd.append('texto', texto.trim())
    enviar(fd)
  }

  const minutos = `${Math.floor(g.segundos / 60)}:${String(g.segundos % 60).padStart(2, '0')}`

  return (
    <div className="flex min-h-full flex-col">
      <div className="flex justify-end pt-1">
        <button onClick={() => { g.cancelar(); aoCancelar() }} className="toque text-[16px] font-medium text-soft">Cancelar</button>
      </div>

      <div className="flex flex-1 flex-col items-center justify-center">
        <Bolha nivel={g.nivel} estado={estado} />

        <div className="mt-8 h-[76px] text-center">
          <AnimatePresence mode="wait">
            {estado === 'gravando' && (
              <m.div key="g" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }}>
                <p className="num text-[17px] font-semibold text-primary-ink">
                  <span className="mr-2 inline-block size-2 animate-pulse rounded-full bg-negative align-middle" />{minutos}
                </p>
                <p className="mt-1.5 text-[22px] font-semibold tracking-tight">Pode falar…</p>
              </m.div>
            )}
            {estado === 'entendendo' && (
              <m.div key="e" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }}>
                <p className="text-[22px] font-semibold tracking-tight">Entendendo…</p>
                <p className="mt-1 text-[15px] text-soft">separando valor, parcelas e cartão</p>
              </m.div>
            )}
            {estado === 'escrevendo' && (
              <m.div key="t" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }}>
                <p className="text-[22px] font-semibold tracking-tight">Escreva do seu jeito</p>
                <p className="mt-1 text-[15px] text-soft">a IA entende e você confere</p>
              </m.div>
            )}
          </AnimatePresence>
        </div>

        {estado === 'gravando' && (
          <div className="relative mt-2 h-6 w-full overflow-hidden text-center">
            <AnimatePresence mode="wait">
              <m.p
                key={exemplo}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                transition={{ duration: 0.35 }}
                className="text-[15px] text-faint"
              >
                {EXEMPLOS[exemplo]}
              </m.p>
            </AnimatePresence>
          </div>
        )}
      </div>

      <div className="pb-seguro pt-4">
        {estado === 'gravando' && (
          <div className="flex flex-col items-center gap-4">
            <button
              onClick={parar}
              aria-label="Parar e enviar"
              className="toque grid size-[76px] place-items-center rounded-full bg-ink text-on-ink shadow-flutua"
            >
              <Square size={26} fill="currentColor" className="rounded-[4px]" />
            </button>
            <button onClick={() => { g.cancelar(); setEstado('escrevendo') }} className="toque flex items-center gap-1.5 text-[15px] font-medium text-soft">
              <Keyboard size={17} /> Prefiro escrever
            </button>
          </div>
        )}
        {estado === 'escrevendo' && (
          <div className="flex items-end gap-2 rounded-[22px] bg-surface p-2 pl-4 shadow-sombra">
            <textarea
              value={texto}
              onChange={(e) => setTexto(e.target.value)}
              rows={2}
              maxLength={4000}
              placeholder="ex.: mercado 230 no pix e farmácia 45 no Nubank"
              className="min-h-[52px] flex-1 resize-none bg-transparent py-2 text-[16px] outline-none placeholder:text-faint"
            />
            <button
              onClick={enviarTexto}
              disabled={texto.trim().length < 3}
              aria-label="Enviar"
              className="toque grid size-11 shrink-0 place-items-center rounded-full bg-primary text-on-primary disabled:opacity-40"
            >
              <ArrowUp size={22} strokeWidth={2.6} />
            </button>
          </div>
        )}
      </div>
    </div>
  )
}

/** A bolha: cresce com o volume da voz; girando enquanto a IA pensa. */
function Bolha({ nivel, estado }: { nivel: ReturnType<typeof useGravador>['nivel']; estado: Estado }) {
  const suave = useSpring(nivel, { damping: 18, stiffness: 260 })
  const escalaNucleo = useTransform(suave, [0, 1], [1, 1.28])
  const escalaHalo = useTransform(suave, [0, 1], [1, 1.75])
  const opacHalo = useTransform(suave, [0, 1], [0.35, 0.8])
  const pensando = estado === 'entendendo'

  return (
    <div className="relative grid size-[240px] place-items-center">
      {/* halo */}
      <m.div
        className="absolute size-[170px] rounded-full bg-primary blur-[38px]"
        style={{ scale: escalaHalo, opacity: opacHalo }}
      />
      {/* anéis que se espalham */}
      {estado === 'gravando' && [0, 1, 2].map((i) => (
        <m.span
          key={i}
          className="absolute size-[150px] rounded-full border border-primary/50"
          initial={{ scale: 0.9, opacity: 0.7 }}
          animate={{ scale: 1.7, opacity: 0 }}
          transition={{ duration: 2.4, repeat: Infinity, delay: i * 0.8, ease: 'easeOut' }}
        />
      ))}
      {/* anel girando (pensando) */}
      <m.div
        className="absolute size-[188px] rounded-full"
        style={{ background: 'conic-gradient(from 0deg, transparent 0deg, var(--primary) 120deg, transparent 240deg)', WebkitMask: 'radial-gradient(circle, transparent 88px, #000 89px)', mask: 'radial-gradient(circle, transparent 88px, #000 89px)' }}
        animate={{ rotate: 360, opacity: pensando ? 1 : 0 }}
        transition={{ rotate: { duration: 1.1, repeat: Infinity, ease: 'linear' }, opacity: { duration: 0.3 } }}
      />
      {/* núcleo: o de fora pulsa (pensando/escrevendo), o de dentro segue a voz */}
      <m.div
        animate={pensando ? { scale: [1, 0.9, 1] } : estado === 'escrevendo' ? { scale: 0.72, opacity: 0.85 } : { scale: 1, opacity: 1 }}
        transition={pensando ? { duration: 1.2, repeat: Infinity, ease: 'easeInOut' } : { type: 'spring', damping: 20 }}
      >
        <m.div
          className="relative size-[150px] rounded-full"
          style={{
            scale: escalaNucleo,
            background: 'radial-gradient(circle at 32% 28%, #ffd8b0 0%, #fb923c 28%, #f97316 52%, #c2410c 100%)',
            boxShadow: 'inset -10px -16px 40px rgba(124, 45, 18, 0.45), inset 8px 10px 26px rgba(255, 255, 255, 0.35), 0 24px 60px -18px rgba(249, 115, 22, 0.8)',
          }}
        >
          <span className="absolute left-[22%] top-[16%] h-[22%] w-[34%] rotate-[-28deg] rounded-full bg-white/40 blur-[6px]" />
        </m.div>
      </m.div>
    </div>
  )
}
