'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { useMotionValue } from 'motion/react'

const TIPOS = ['audio/mp4', 'audio/webm;codecs=opus', 'audio/webm', 'audio/ogg;codecs=opus']
const MAX_SEGUNDOS = 90

/**
 * Grava o microfone (no iPhone sai audio/mp4) e mede o volume em tempo real
 * (nivel: 0..1, para a bolha que pulsa com a voz).
 */
export function useGravador() {
  const [gravando, setGravando] = useState(false)
  const [segundos, setSegundos] = useState(0)
  const nivel = useMotionValue(0)
  const rec = useRef<MediaRecorder | null>(null)
  const pedacos = useRef<Blob[]>([])
  const fim = useRef<((b: Blob | null) => void) | null>(null)
  const limpar = useRef<() => void>(() => {})

  const encerrar = useCallback(() => {
    limpar.current()
    limpar.current = () => {}
    setGravando(false)
    nivel.set(0)
  }, [nivel])

  useEffect(() => () => {
    if (rec.current?.state === 'recording') {
      fim.current = null
      rec.current.stop()
    }
    limpar.current()
  }, [])

  const iniciar = useCallback(async (): Promise<string | null> => {
    if (typeof MediaRecorder === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
      return 'Este aparelho não deixa gravar áudio aqui.'
    }
    let stream: MediaStream
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } })
    } catch {
      return 'Libere o microfone para o app (Ajustes do iPhone → Safari → Microfone).'
    }
    const mime = TIPOS.find((t) => MediaRecorder.isTypeSupported?.(t))
    const r = new MediaRecorder(stream, mime ? { mimeType: mime } : undefined)
    pedacos.current = []
    r.ondataavailable = (e) => e.data.size && pedacos.current.push(e.data)
    r.onstop = () => {
      const blob = pedacos.current.length ? new Blob(pedacos.current, { type: r.mimeType || mime || 'audio/mp4' }) : null
      fim.current?.(blob)
      fim.current = null
    }

    // volume (AnalyserNode)
    const Ctx = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext
    const ctx = new Ctx()
    const fonte = ctx.createMediaStreamSource(stream)
    const analisador = ctx.createAnalyser()
    analisador.fftSize = 512
    fonte.connect(analisador)
    const buf = new Uint8Array(analisador.fftSize)
    let raf = 0
    const medir = () => {
      analisador.getByteTimeDomainData(buf)
      let soma = 0
      for (const v of buf) soma += ((v - 128) / 128) ** 2
      const rms = Math.sqrt(soma / buf.length)
      nivel.set(Math.min(1, nivel.get() * 0.6 + Math.min(1, rms * 5) * 0.4))
      raf = requestAnimationFrame(medir)
    }
    raf = requestAnimationFrame(medir)

    const inicio = Date.now()
    setSegundos(0)
    const relogio = setInterval(() => {
      const s = Math.floor((Date.now() - inicio) / 1000)
      setSegundos(s)
      if (s >= MAX_SEGUNDOS && r.state === 'recording') r.stop()
    }, 250)

    limpar.current = () => {
      cancelAnimationFrame(raf)
      clearInterval(relogio)
      stream.getTracks().forEach((t) => t.stop())
      ctx.close().catch(() => {})
    }
    rec.current = r
    r.start(250)
    setGravando(true)
    return null
  }, [nivel])

  /** Para e devolve o áudio. */
  const parar = useCallback(() => new Promise<Blob | null>((resolve) => {
    const r = rec.current
    if (!r || r.state !== 'recording') return resolve(null)
    fim.current = (b) => { encerrar(); resolve(b) }
    r.stop()
  }), [encerrar])

  /** Para e joga fora. */
  const cancelar = useCallback(() => {
    const r = rec.current
    fim.current = null
    if (r && r.state === 'recording') r.stop()
    encerrar()
  }, [encerrar])

  return { gravando, segundos, nivel, iniciar, parar, cancelar }
}
