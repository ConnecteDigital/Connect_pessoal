'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { Check } from 'lucide-react'
import { lerValor, reais } from '@/lib/domain/dinheiro'
import { formatarDocumento, type ContaBase } from '@/lib/domain/recebimento'
import { arquivarContaRecebimento, salvarContaRecebimento } from '@/app/actions/cadastros'
import { Sheet } from '@/components/ui/Sheet'
import { useToast } from '@/components/ui/Toast'
import { IconeConta } from './UsoConta'

export const CORES_CONTA = ['#15803d', '#0f766e', '#1d4ed8', '#6d28d9', '#f97316', '#be123c', '#b45309', '#141210']

/** Cadastro de uma conta que recebe (empresa/CNPJ, banco, limite por mês). */
export function EditorRecebimento({ conta, aoFechar, corNova }: { conta: ContaBase | 'nova' | null; aoFechar: () => void; corNova?: string }) {
  return (
    <Sheet aberto={!!conta} aoFechar={aoFechar} titulo={conta === 'nova' ? 'Nova conta que recebe' : 'Conta que recebe'} alto>
      {conta && <Formulario key={conta === 'nova' ? 'nova' : conta.id} conta={conta === 'nova' ? null : conta} aoFechar={aoFechar} corNova={corNova} />}
    </Sheet>
  )
}

/** CNPJ enquanto digita: 12.345.678/0001-90 */
function mascara(v: string): string {
  const d = v.replace(/\D/g, '').slice(0, 14)
  // até 11 números parece CPF; passou disso, CNPJ
  if (d.length <= 11) return d.replace(/^(\d{3})(\d)/, '$1.$2').replace(/^(\d{3})\.(\d{3})(\d)/, '$1.$2.$3').replace(/\.(\d{3})(\d{1,2})$/, '.$1-$2')
  return d.replace(/^(\d{2})(\d{3})(\d{3})(\d{1,4})(\d{0,2})$/, (_, a, b, c, e, f) => `${a}.${b}.${c}/${e}${f ? `-${f}` : ''}`)
}

function Formulario({ conta, aoFechar, corNova }: { conta: ContaBase | null; aoFechar: () => void; corNova?: string }) {
  const router = useRouter()
  const toast = useToast()
  const [enviando, start] = useTransition()
  const [nome, setNome] = useState(conta?.nome ?? '')
  const [banco, setBanco] = useState(conta?.banco ?? '')
  const [doc, setDoc] = useState(formatarDocumento(conta?.documento ?? null) ?? '')
  const [limite, setLimite] = useState(conta?.limite_mensal ? String(conta.limite_mensal).replace('.', ',') : '')
  const [cor, setCor] = useState(conta?.cor ?? corNova ?? CORES_CONTA[0])
  const valorLimite = lerValor(limite)

  const salvar = () => start(async () => {
    const r = await salvarContaRecebimento({ id: conta?.id, nome, banco, documento: doc, limite_mensal: limite ? valorLimite : null, cor })
    if (!r.ok) return toast(r.erro, 'erro')
    toast(conta ? 'Conta salva' : 'Conta adicionada')
    aoFechar()
    router.refresh()
  })

  const guardar = () => start(async () => {
    if (!conta) return
    const r = await arquivarContaRecebimento(conta.id, !conta.arquivada)
    if (!r.ok) return toast(r.erro, 'erro')
    toast(conta.arquivada ? 'Conta de volta' : 'Conta guardada')
    aoFechar()
    router.refresh()
  })

  const campo = 'w-44 rounded-[9px] bg-chip px-2.5 py-1.5 text-right text-[16px] font-medium outline-none placeholder:text-faint'
  return (
    <div className="flex min-h-full flex-col pb-2">
      {/* prévia */}
      <div className="folha mt-1 flex items-center gap-3 p-4">
        <IconeConta cor={cor} tamanho={48} />
        <div className="min-w-0 flex-1">
          <p className="truncate text-[18px] font-semibold">{nome || 'Nome da conta'}</p>
          <p className="truncate text-[14px] text-soft">{[banco, doc].filter(Boolean).join(' · ') || 'banco · CNPJ'}</p>
        </div>
        {valorLimite ? <p className="num text-right text-[13px] text-soft">até<br /><b className="text-[15px] text-fg">{reais(valorLimite)}</b>/mês</p> : null}
      </div>

      <div className="sem-barra -mx-5 mt-4 flex gap-2.5 overflow-x-auto px-5 py-1">
        {CORES_CONTA.map((c) => (
          <button key={c} onClick={() => setCor(c)} aria-label={`Cor ${c}`} className="toque relative grid size-9 shrink-0 place-items-center rounded-full" style={{ background: c, boxShadow: cor === c ? `0 0 0 3px var(--background), 0 0 0 5px ${c}` : 'none' }}>
            {cor === c && <Check size={16} strokeWidth={3} className="text-white" />}
          </button>
        ))}
      </div>

      <div className="folha mt-4 divide-y divide-line">
        <label className="flex h-[54px] items-center justify-between gap-3 px-4">
          <span className="text-[16px]">Nome</span>
          <input value={nome} onChange={(e) => setNome(e.target.value)} maxLength={40} placeholder="Eletromark" className={campo} />
        </label>
        <label className="flex h-[54px] items-center justify-between gap-3 px-4">
          <span className="text-[16px]">Banco</span>
          <input value={banco} onChange={(e) => setBanco(e.target.value)} maxLength={30} placeholder="opcional" className={campo} />
        </label>
        <label className="flex h-[54px] items-center justify-between gap-3 px-4">
          <span className="text-[16px]">CNPJ</span>
          <input inputMode="numeric" value={doc} onChange={(e) => setDoc(mascara(e.target.value))} placeholder="opcional" className={`num ${campo}`} />
        </label>
        <label className="flex h-[54px] items-center justify-between gap-3 px-4">
          <span className="text-[16px]">Limite por mês</span>
          <input inputMode="decimal" value={limite} onChange={(e) => setLimite(e.target.value)} placeholder="15.000" className={`num ${campo}`} />
        </label>
      </div>
      <p className="mt-2 px-1 text-[13px] leading-snug text-soft">
        Com limite, o app mostra quanto já entrou no mês e avisa quando chegar perto. Batido o limite, ele sugere a próxima conta da lista.
      </p>

      <div className="pb-seguro sticky bottom-0 -mx-5 mt-auto bg-gradient-to-t from-bg from-70% to-transparent px-5 pt-6">
        <button disabled={enviando} onClick={salvar} className="toque h-[54px] w-full rounded-[18px] bg-primary text-[17px] font-semibold text-on-primary disabled:opacity-60">
          {enviando ? 'Salvando…' : 'Salvar'}
        </button>
        {conta && (
          <button disabled={enviando} onClick={guardar} className="toque mt-1 h-[46px] w-full text-[15px] font-medium text-soft">
            {conta.arquivada ? 'Voltar a usar esta conta' : 'Guardar conta (não uso mais)'}
          </button>
        )}
      </div>
    </div>
  )
}
