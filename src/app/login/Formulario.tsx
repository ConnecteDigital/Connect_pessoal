'use client'

import { useActionState, useState } from 'react'
import { entrar, esqueciSenha } from '@/app/actions/auth'

export function Formulario({ erroLink }: { erroLink: boolean }) {
  const [modo, setModo] = useState<'entrar' | 'esqueci'>('entrar')
  const [r, enviar, enviando] = useActionState(entrar, null)
  const [r2, pedir, pedindo] = useActionState(esqueciSenha, null)

  const campo = 'h-[54px] w-full rounded-[16px] border border-white/10 bg-white/[0.06] px-4 text-[17px] text-white outline-none transition-colors placeholder:text-white/35 focus:border-[#f97316]/70 focus:bg-white/[0.09]'

  if (modo === 'esqueci') {
    return (
      <form action={pedir} className="space-y-3">
        {r2?.ok ? (
          <p className="rounded-[16px] bg-white/[0.06] p-4 text-[15px] text-white/80">Se o e-mail estiver cadastrado, chega um link para criar a senha nova. Veja também o spam.</p>
        ) : (
          <>
            <input name="email" type="email" autoComplete="email" inputMode="email" placeholder="Seu e-mail" required className={campo} />
            {r2 && !r2.ok && <p className="text-[14px] text-[#fb7185]">{r2.erro}</p>}
            <button disabled={pedindo} className="toque h-[54px] w-full rounded-[16px] bg-[#f97316] text-[17px] font-semibold text-white disabled:opacity-60">
              {pedindo ? 'Enviando…' : 'Mandar link'}
            </button>
          </>
        )}
        <button type="button" onClick={() => setModo('entrar')} className="toque w-full py-2 text-[15px] font-medium text-white/60">Voltar</button>
      </form>
    )
  }

  return (
    <form action={enviar} className="space-y-3">
      <input name="email" type="email" autoComplete="username" inputMode="email" placeholder="E-mail" required className={campo} />
      <input name="senha" type="password" autoComplete="current-password" placeholder="Senha" required className={campo} />
      {(r && !r.ok) && <p className="text-[14px] text-[#fb7185]">{r.erro}</p>}
      {erroLink && !r && <p className="text-[14px] text-[#fb7185]">O link venceu. Peça outro em “Esqueci a senha”.</p>}
      <button disabled={enviando} className="toque h-[54px] w-full rounded-[16px] bg-[#f97316] text-[17px] font-semibold text-white shadow-[0_14px_34px_-14px_rgba(249,115,22,0.9)] disabled:opacity-60">
        {enviando ? 'Entrando…' : 'Entrar'}
      </button>
      <button type="button" onClick={() => setModo('esqueci')} className="toque w-full py-2 text-[15px] font-medium text-white/60">Esqueci a senha</button>
    </form>
  )
}
