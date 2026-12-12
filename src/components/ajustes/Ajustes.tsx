'use client'

import { useEffect, useState, useSyncExternalStore, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { Bell, ChevronRight, LogOut, Moon, Plus, Sun, SunMoon } from 'lucide-react'
import type { Cartao, Categoria, Perfil } from '@/lib/types'
import type { ContaBase, UsoConta } from '@/lib/domain/recebimento'
import type { ResumoCartao } from '@/lib/domain/carteira'
import { reais } from '@/lib/domain/dinheiro'
import { avisosNoAparelho, cancelarAvisos, inscreverAvisos, salvarPerfil } from '@/app/actions/cadastros'
import { sairDaConta } from '@/app/actions/contas'
import { Revelar } from '@/components/ui/Revelar'
import { Segmentado } from '@/components/ui/Segmentado'
import { IconeCategoria } from '@/components/ui/IconeCategoria'
import { useToast } from '@/components/ui/Toast'
import { Interruptor } from '@/components/lancar/Lancar'
import { EditorCartao } from './EditorCartao'
import { EditorCategoria } from './EditorCategoria'
import { CORES_CONTA, EditorRecebimento } from '@/components/recebimento/EditorRecebimento'
import { LinhaUsoConta } from '@/components/recebimento/UsoConta'

export function Ajustes({ perfil, email, cartoes, carteira, categorias, contas, vapid, novoCartao = false, novaConta = false }: {
  perfil: Perfil
  email: string | null
  cartoes: Cartao[]
  carteira: ResumoCartao[]
  categorias: Categoria[]
  /** contas que recebem (CNPJ), com o uso do mês */
  contas: UsoConta[]
  vapid: string | null
  /** veio de Entradas: já abre o cadastro de conta */
  novaConta?: boolean
  /** veio do "+" dos cartões no Início: já abre o cadastro */
  novoCartao?: boolean
}) {
  const router = useRouter()
  const toast = useToast()
  const [, start] = useTransition()
  const [nome, setNome] = useState(perfil.nome ?? '')
  const apelidoSalvo = (perfil.config as { apelido?: unknown } | null)?.apelido
  const [apelido, setApelido] = useState(typeof apelidoSalvo === 'string' ? apelidoSalvo : '')
  const [cartaoAberto, setCartaoAberto] = useState<Cartao | 'novo' | null>(novoCartao ? 'novo' : null)
  const [contaAberta, setContaAberta] = useState<ContaBase | 'nova' | null>(novaConta ? 'nova' : null)
  const [categoriaAberta, setCategoriaAberta] = useState<Categoria | 'saida' | 'entrada' | null>(null)
  const [verCats, setVerCats] = useState<'saida' | 'entrada'>('saida')

  // abriu com #cartoes (vindo do "adicione seu cartão")
  useEffect(() => {
    if (location.hash === '#cartoes' || location.hash === '#recebe') document.getElementById(location.hash.slice(1))?.scrollIntoView({ behavior: 'smooth' })
  }, [])

  const salvarNome = () => {
    if (!nome.trim() || nome.trim() === perfil.nome) return
    start(async () => {
      const r = await salvarPerfil({ nome })
      if (!r.ok) return toast(r.erro, 'erro')
      toast('Nome salvo')
      router.refresh()
    })
  }

  const salvarApelido = () => {
    if (apelido.trim() === (typeof apelidoSalvo === 'string' ? apelidoSalvo : '')) return
    start(async () => {
      const r = await salvarPerfil({ apelido: apelido.trim() || null })
      if (!r.ok) return toast(r.erro, 'erro')
      toast(apelido.trim() ? `Conta agora se chama ${apelido.trim()}` : 'Nome da conta tirado')
      router.refresh()
    })
  }

  const usado = (id: string) => carteira.find((c) => c.id === id)

  return (
    <div className="space-y-8">
      <Revelar ordem={1}>
        <div className="folha flex items-center gap-4 p-4">
          <span className="grid size-14 shrink-0 place-items-center rounded-full bg-ink text-[24px] font-semibold text-on-ink">{(nome || email || '?').charAt(0).toUpperCase()}</span>
          <div className="min-w-0 flex-1">
            <input
              value={nome}
              onChange={(e) => setNome(e.target.value)}
              onBlur={salvarNome}
              onKeyDown={(e) => e.key === 'Enter' && (e.target as HTMLInputElement).blur()}
              placeholder="Seu nome"
              maxLength={60}
              className="w-full bg-transparent text-[20px] font-semibold tracking-tight outline-none"
            />
            <p className="truncate text-[14px] text-soft">{email}</p>
          </div>
        </div>
        <label className="folha mt-2 flex h-[52px] items-center justify-between gap-3 px-4">
          <span className="text-[16px]">Nome desta conta</span>
          <input
            value={apelido}
            onChange={(e) => setApelido(e.target.value)}
            onBlur={salvarApelido}
            onKeyDown={(e) => e.key === 'Enter' && (e.target as HTMLInputElement).blur()}
            placeholder="Pessoal, Família…"
            maxLength={24}
            className="w-40 rounded-[9px] bg-chip px-2.5 py-1.5 text-right text-[16px] font-medium outline-none placeholder:text-faint"
          />
        </label>
        <p className="mt-1.5 px-1 text-[13px] text-soft">Aparece na troca de contas e nos avisos. Útil quando há mais de uma conta no iPhone.</p>
      </Revelar>

      <Revelar ordem={2}>
        <Avisos perfil={perfil} vapid={vapid} />
      </Revelar>

      <Revelar ordem={3}>
        <section id="cartoes" className="scroll-mt-6">
          <Titulo>Cartões de crédito</Titulo>
          <div className="folha divide-y divide-line overflow-hidden">
            {cartoes.map((k) => {
              const r = usado(k.id)
              return (
                <button key={k.id} onClick={() => setCartaoAberto(k)} className={`toque flex w-full items-center gap-3 px-4 py-3 text-left ${k.arquivado ? 'opacity-50' : ''}`}>
                  <span className="h-[30px] w-[46px] shrink-0 rounded-[7px] shadow-[inset_0_0_0_1px_rgba(255,255,255,0.18)]" style={{ background: `linear-gradient(135deg, ${k.cor}, ${k.cor}bb)` }} />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[16px] font-semibold">{k.nome}{k.final ? <span className="font-normal text-faint"> ·· {k.final}</span> : null}</span>
                    <span className="block truncate text-[13px] text-soft">
                      {k.arquivado ? 'guardado' : `fecha dia ${k.dia_fechamento} · vence dia ${k.dia_vencimento}${r?.limite ? ` · livre ${reais(r.disponivel)}` : ''}`}
                    </span>
                  </span>
                  <ChevronRight size={18} className="text-faint" />
                </button>
              )
            })}
            <button onClick={() => setCartaoAberto('novo')} className="toque flex w-full items-center gap-3 px-4 py-3.5 text-[16px] font-semibold text-primary-ink">
              <span className="grid h-[30px] w-[46px] place-items-center rounded-[7px] border-2 border-dashed border-primary/40"><Plus size={16} /></span>
              Adicionar cartão
            </button>
          </div>
        </section>
      </Revelar>

      <Revelar ordem={3}>
        <section id="recebe" className="scroll-mt-6">
          <Titulo>Onde você recebe (contas e CNPJ)</Titulo>
          <div className="folha divide-y divide-line overflow-hidden">
            {contas.map((u) => (
              <button key={u.id} onClick={() => setContaAberta(u)} className="toque block w-full px-4 py-3 text-left">
                <LinhaUsoConta u={u} />
              </button>
            ))}
            <button onClick={() => setContaAberta('nova')} className="toque flex w-full items-center gap-3 px-4 py-3.5 text-[16px] font-semibold text-primary-ink">
              <span className="grid size-10 place-items-center rounded-[12px] border-2 border-dashed border-primary/40"><Plus size={16} /></span>
              Adicionar conta
            </button>
          </div>
          <p className="mt-1.5 px-1 text-[13px] text-soft">
            {contas.length > 1 ? 'A de cima é a primeira a receber. Batido o limite do mês, o app sugere a próxima.' : 'Cadastre as contas/empresas onde o dinheiro cai para ver as entradas separadas e o limite de cada uma.'}
          </p>
        </section>
      </Revelar>

      <Revelar ordem={4}>
        <section>
          <Titulo>Categorias</Titulo>
          <Segmentado opcoes={[{ valor: 'saida', rotulo: 'Gastos' }, { valor: 'entrada', rotulo: 'Entradas' }]} valor={verCats} aoMudar={setVerCats} />
          <div className="folha mt-3 grid grid-cols-4 gap-x-2 gap-y-4 p-4">
            {categorias.filter((c) => c.natureza === verCats).map((c) => (
              <button key={c.id} onClick={() => setCategoriaAberta(c)} className={`toque flex flex-col items-center gap-1.5 ${c.arquivada ? 'opacity-35' : ''}`}>
                <IconeCategoria icone={c.icone} cor={c.cor} tamanho={46} />
                <span className="line-clamp-1 text-[12px] text-soft">{c.nome}</span>
              </button>
            ))}
            <button onClick={() => setCategoriaAberta(verCats)} className="toque flex flex-col items-center gap-1.5">
              <span className="grid size-[46px] place-items-center rounded-[15px] border-2 border-dashed border-line-strong text-soft"><Plus size={20} /></span>
              <span className="text-[12px] text-soft">Nova</span>
            </button>
          </div>
        </section>
      </Revelar>

      <Revelar ordem={5}>
        <section>
          <Titulo>Aparência</Titulo>
          <Tema />
        </section>
      </Revelar>

      <Revelar ordem={6}>
        <form action={sairDaConta}>
          <button className="toque folha flex h-[54px] w-full items-center justify-center gap-2 text-[16px] font-semibold text-negative">
            <LogOut size={18} /> Sair
          </button>
        </form>
        <p className="mt-4 text-center text-[12px] text-faint">Connect Controle · Connect Digital</p>
      </Revelar>

      <EditorRecebimento
        conta={contaAberta}
        corNova={CORES_CONTA[contas.length % CORES_CONTA.length]}
        aoFechar={() => {
          setContaAberta(null)
          if (novaConta) router.replace('/ajustes#recebe', { scroll: false })
        }}
      />
      <EditorCartao
        cartao={cartaoAberto}
        aoFechar={() => {
          setCartaoAberto(null)
          // tira o ?novo=cartao da URL pra não reabrir ao atualizar
          if (novoCartao) router.replace('/ajustes#cartoes', { scroll: false })
        }}
      />
      <EditorCategoria alvo={categoriaAberta} aoFechar={() => setCategoriaAberta(null)} />
    </div>
  )
}

function Titulo({ children }: { children: React.ReactNode }) {
  return <h2 className="mb-2 px-1 text-[13px] font-semibold uppercase tracking-wide text-faint">{children}</h2>
}

// ---------- avisos (notificação no iPhone) -------------------------------------------

const assinaturaPermissao = (cb: () => void) => {
  window.addEventListener('focus', cb)
  return () => window.removeEventListener('focus', cb)
}

function chave(b64: string) {
  const pad = '='.repeat((4 - (b64.length % 4)) % 4)
  const raw = atob((b64 + pad).replace(/-/g, '+').replace(/_/g, '/'))
  return Uint8Array.from(raw, (c) => c.charCodeAt(0))
}

function Avisos({ perfil, vapid }: { perfil: Perfil; vapid: string | null }) {
  const router = useRouter()
  const toast = useToast()
  const [enviando, start] = useTransition()
  const [ativos, setAtivos] = useState(perfil.avisos_ativos)
  const [dias, setDias] = useState(perfil.avisar_dias_antes)
  // este aparelho está inscrito? (o perfil pode estar ligado sem o iPhone ter aceitado)
  const [inscrito, setInscrito] = useState<boolean | null>(null)
  useEffect(() => {
    if (!('serviceWorker' in navigator) || !('PushManager' in window)) return
    navigator.serviceWorker.ready
      .then((r) => r.pushManager.getSubscription())
      .then(async (s) => setInscrito(s ? ((await avisosNoAparelho(s.endpoint)) as { ok: boolean; dados?: boolean }).dados === true : false))
      .catch(() => setInscrito(false))
  }, [])
  const suporte = useSyncExternalStore(
    assinaturaPermissao,
    () => ('serviceWorker' in navigator && 'PushManager' in window ? 'sim' : /iphone|ipad/i.test(navigator.userAgent) ? 'instalar' : 'nao'),
    () => 'sim',
  )

  const ligar = (v: boolean) => start(async () => {
    setAtivos(v)
    try {
      const reg = await navigator.serviceWorker.ready
      if (v) {
        if (!vapid) throw new Error('Os avisos ainda não foram configurados no servidor.')
        const perm = await Notification.requestPermission()
        if (perm !== 'granted') throw new Error('Permita as notificações para o app nos Ajustes do iPhone.')
        const sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: chave(vapid) })
        const j = sub.toJSON() as { endpoint: string; keys: { p256dh: string; auth: string } }
        const r = await inscreverAvisos(j, navigator.userAgent.match(/\(([^)]+)\)/)?.[1])
        if (!r.ok) throw new Error(r.erro)
      } else {
        // só tira esta conta; o iPhone continua inscrito para as outras contas dele
        const sub = await reg.pushManager.getSubscription()
        if (sub) await cancelarAvisos(sub.endpoint)
      }
      const r = await salvarPerfil({ avisos_ativos: v })
      if (!r.ok) throw new Error(r.erro)
      setInscrito(v)
      toast(v ? 'Avisos ligados' : 'Avisos desligados')
      router.refresh()
    } catch (e) {
      setAtivos(!v)
      toast(e instanceof Error ? e.message : 'Não deu para ligar os avisos.', 'erro')
    }
  })

  const mudarDias = (n: number) => {
    setDias(n)
    start(async () => {
      const r = await salvarPerfil({ avisar_dias_antes: n })
      if (!r.ok) toast(r.erro, 'erro')
    })
  }

  return (
    <section>
      <Titulo>Avisos</Titulo>
      <div className="folha divide-y divide-line">
        <div className="flex items-center gap-3 px-4 py-3">
          <span className="grid size-9 shrink-0 place-items-center rounded-[11px] bg-negative text-white"><Bell size={18} /></span>
          <div className="min-w-0 flex-1">
            <p className="text-[16px] font-medium">Avisar das contas</p>
            <p className="text-[13px] text-soft">notificação no iPhone às 8h</p>
          </div>
          <Interruptor ligado={ativos && inscrito === true} aoMudar={(v) => !enviando && ligar(v)} />
        </div>
        <div className="flex items-center justify-between gap-3 px-4 py-3">
          <span className="text-[16px]">Avisar antes</span>
          <div className="flex gap-1">
            {[0, 1, 2, 3].map((n) => (
              <button key={n} onClick={() => mudarDias(n)} className={`toque h-8 rounded-full px-3 text-[14px] font-semibold ${dias === n ? 'bg-ink text-on-ink' : 'bg-chip text-soft'}`}>
                {n === 0 ? 'No dia' : `${n}d`}
              </button>
            ))}
          </div>
        </div>
      </div>
      {suporte !== 'sim' && (
        <p className="mt-2 px-1 text-[13px] text-soft">
          {suporte === 'instalar' ? 'No iPhone, os avisos só funcionam com o app instalado: Compartilhar → Adicionar à Tela de Início.' : 'Este navegador não recebe avisos.'}
        </p>
      )}
    </section>
  )
}

// ---------- tema ------------------------------------------------------------------

type TemaV = 'auto' | 'claro' | 'escuro'
const assinaTema = (cb: () => void) => {
  window.addEventListener('storage', cb)
  window.addEventListener('tema', cb)
  return () => { window.removeEventListener('storage', cb); window.removeEventListener('tema', cb) }
}

function Tema() {
  const tema = useSyncExternalStore(assinaTema, () => (localStorage.getItem('tema') as TemaV) || 'auto', () => 'auto' as TemaV)
  const mudar = (t: TemaV) => {
    localStorage.setItem('tema', t)
    const escuro = t === 'escuro' || (t === 'auto' && matchMedia('(prefers-color-scheme: dark)').matches)
    document.documentElement.dataset.theme = escuro ? 'dark' : 'light'
    window.dispatchEvent(new Event('tema'))
  }
  return (
    <Segmentado
      opcoes={[
        { valor: 'auto', rotulo: <span className="flex items-center justify-center gap-1.5"><SunMoon size={15} /> Auto</span> },
        { valor: 'claro', rotulo: <span className="flex items-center justify-center gap-1.5"><Sun size={15} /> Claro</span> },
        { valor: 'escuro', rotulo: <span className="flex items-center justify-center gap-1.5"><Moon size={15} /> Escuro</span> },
      ]}
      valor={tema}
      aoMudar={mudar}
    />
  )
}
