'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { Check } from 'lucide-react'
import type { Cartao } from '@/lib/types'
import { CORES_CARTAO } from '@/lib/cor'
import { hojeBrasil } from '@/lib/domain/datas'
import { lerValor } from '@/lib/domain/dinheiro'
import { arquivarCartao, salvarCartao } from '@/app/actions/cadastros'
import { Sheet } from '@/components/ui/Sheet'
import { useToast } from '@/components/ui/Toast'
import { CartaoVisual } from '@/components/carteira/CartaoVisual'

/** Novo cartão / editar: com o cartão desenhado mudando ao vivo. */
export function EditorCartao({ cartao, aoFechar }: { cartao: Cartao | 'novo' | null; aoFechar: () => void }) {
  return (
    <Sheet aberto={!!cartao} aoFechar={aoFechar} titulo={cartao === 'novo' ? 'Novo cartão' : 'Cartão'} alto>
      {cartao && <Formulario key={cartao === 'novo' ? 'novo' : cartao.id} cartao={cartao === 'novo' ? null : cartao} aoFechar={aoFechar} />}
    </Sheet>
  )
}

function Formulario({ cartao, aoFechar }: { cartao: Cartao | null; aoFechar: () => void }) {
  const router = useRouter()
  const toast = useToast()
  const [enviando, start] = useTransition()
  const [nome, setNome] = useState(cartao?.nome ?? '')
  const [final, setFinal] = useState(cartao?.final ?? '')
  const [fecha, setFecha] = useState(String(cartao?.dia_fechamento ?? ''))
  const [vence, setVence] = useState(String(cartao?.dia_vencimento ?? ''))
  const [limite, setLimite] = useState(cartao?.limite ? String(cartao.limite).replace('.', ',') : '')
  const [cor, setCor] = useState(cartao?.cor ?? CORES_CARTAO[2])
  const hoje = hojeBrasil()

  const previa = {
    id: 'x', nome: nome || 'Seu cartão', final: final || null, cor, dia_fechamento: Number(fecha) || 1, dia_vencimento: Number(vence) || 10,
    limite: lerValor(limite), aberta: { vencimento: hoje, fechamento: hoje, total: 0, em_aberto: 0, itens: 0 }, fechada: null,
    comprometido: 0, disponivel: lerValor(limite),
  }

  const salvar = () => start(async () => {
    const r = await salvarCartao({
      id: cartao?.id, nome, final: final || undefined, dia_fechamento: Number(fecha), dia_vencimento: Number(vence),
      limite: limite ? lerValor(limite) : null, cor,
    })
    if (!r.ok) return toast(r.erro, 'erro')
    toast(cartao ? 'Cartão salvo' : 'Cartão adicionado')
    aoFechar()
    router.refresh()
  })

  const guardar = () => start(async () => {
    if (!cartao) return
    const r = await arquivarCartao(cartao.id, !cartao.arquivado)
    if (!r.ok) return toast(r.erro, 'erro')
    toast(cartao.arquivado ? 'Cartão de volta' : 'Cartão guardado')
    aoFechar()
    router.refresh()
  })

  const campo = 'w-36 rounded-[9px] bg-chip px-2.5 py-1.5 text-right text-[16px] font-medium outline-none'
  return (
    <div className="flex min-h-full flex-col pb-2">
      <div className="mx-auto w-[88%] pt-1"><CartaoVisual c={previa} /></div>

      <div className="sem-barra -mx-5 mt-5 flex gap-2.5 overflow-x-auto px-5 py-1">
        {CORES_CARTAO.map((c) => (
          <button key={c} onClick={() => setCor(c)} aria-label={`Cor ${c}`} className="toque relative grid size-9 shrink-0 place-items-center rounded-full" style={{ background: c, boxShadow: cor === c ? `0 0 0 3px var(--background), 0 0 0 5px ${c}` : 'inset 0 0 0 1px rgba(0,0,0,0.08)' }}>
            {cor === c && <Check size={16} strokeWidth={3} className={c === '#c0c0c8' ? 'text-black' : 'text-white'} />}
          </button>
        ))}
      </div>

      <div className="folha mt-4 divide-y divide-line">
        <label className="flex h-[54px] items-center justify-between gap-3 px-4">
          <span className="text-[16px]">Nome</span>
          <input value={nome} onChange={(e) => setNome(e.target.value)} maxLength={40} placeholder="Nubank" className={campo} />
        </label>
        <label className="flex h-[54px] items-center justify-between gap-3 px-4">
          <span className="text-[16px]">Final (4 números)</span>
          <input inputMode="numeric" value={final} onChange={(e) => setFinal(e.target.value.replace(/\D/g, '').slice(0, 4))} placeholder="opcional" className={`num ${campo}`} />
        </label>
        <label className="flex h-[54px] items-center justify-between gap-3 px-4">
          <span className="text-[16px]">Fecha no dia</span>
          <input inputMode="numeric" value={fecha} onChange={(e) => setFecha(e.target.value.replace(/\D/g, '').slice(0, 2))} placeholder="25" className={`num ${campo}`} />
        </label>
        <label className="flex h-[54px] items-center justify-between gap-3 px-4">
          <span className="text-[16px]">Vence no dia</span>
          <input inputMode="numeric" value={vence} onChange={(e) => setVence(e.target.value.replace(/\D/g, '').slice(0, 2))} placeholder="5" className={`num ${campo}`} />
        </label>
        <label className="flex h-[54px] items-center justify-between gap-3 px-4">
          <span className="text-[16px]">Limite</span>
          <input inputMode="decimal" value={limite} onChange={(e) => setLimite(e.target.value)} placeholder="opcional" className={`num ${campo}`} />
        </label>
      </div>
      <p className="mt-2 px-1 text-[13px] text-soft">Compra feita no dia do fechamento ou depois já vai para a fatura do mês seguinte.</p>

      <div className="pb-seguro sticky bottom-0 -mx-5 mt-auto bg-gradient-to-t from-bg from-70% to-transparent px-5 pt-6">
        <button disabled={enviando} onClick={salvar} className="toque h-[54px] w-full rounded-[18px] bg-primary text-[17px] font-semibold text-on-primary disabled:opacity-60">
          {enviando ? 'Salvando…' : 'Salvar'}
        </button>
        {cartao && (
          <button disabled={enviando} onClick={guardar} className="toque mt-1 h-[46px] w-full text-[15px] font-medium text-soft">
            {cartao.arquivado ? 'Voltar a usar este cartão' : 'Guardar cartão (não uso mais)'}
          </button>
        )}
      </div>
    </div>
  )
}
