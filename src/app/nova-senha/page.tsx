'use client'

import { useActionState } from 'react'
import { definirSenha } from '@/app/actions/auth'
import { Logo } from '@/components/marca/Logo'

export default function NovaSenha() {
  const [r, enviar, enviando] = useActionState(definirSenha, null)
  return (
    <main className="pt-seguro pb-seguro flex min-h-dvh flex-col justify-center bg-[#0a0908] px-6 text-white">
      <form action={enviar} className="mx-auto w-full max-w-[400px] space-y-3">
        <div className="mb-8 flex flex-col items-center text-center">
          <Logo tamanho={60} prioridade />
          <h1 className="mt-5 text-[26px] font-semibold tracking-tight">Crie sua senha</h1>
          <p className="mt-1 text-[15px] text-white/50">Pelo menos 8 caracteres.</p>
        </div>
        <input name="senha" type="password" autoComplete="new-password" minLength={8} required placeholder="Senha nova"
          className="h-[54px] w-full rounded-[16px] border border-white/10 bg-white/[0.06] px-4 text-[17px] outline-none placeholder:text-white/35 focus:border-[#f97316]/70" />
        {r && !r.ok && <p className="text-[14px] text-[#fb7185]">{r.erro}</p>}
        <button disabled={enviando} className="toque h-[54px] w-full rounded-[16px] bg-[#f97316] text-[17px] font-semibold disabled:opacity-60">
          {enviando ? 'Salvando…' : 'Salvar e entrar'}
        </button>
      </form>
    </main>
  )
}
