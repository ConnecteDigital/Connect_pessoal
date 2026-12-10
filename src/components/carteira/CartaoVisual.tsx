import type { ResumoCartao } from '@/lib/domain/carteira'
import { dataCurta } from '@/lib/domain/datas'
import { clara, misturar } from '@/lib/cor'
import { Dinheiro } from '@/components/ui/Dinheiro'

/**
 * O cartão desenhado: gradiente da cor escolhida, anéis do símbolo Connect
 * ao fundo e um brilho que atravessa de tempos em tempos.
 * No topo (a parte que aparece na pilha): nome, final e a fatura aberta.
 */
export function CartaoVisual({ c, brilhoAtraso = 1.2 }: { c: ResumoCartao; brilhoAtraso?: number }) {
  const base = c.cor || '#141210'
  const textoEscuro = clara(base)
  const fundo = `linear-gradient(140deg, ${misturar(base, '#ffffff', 0.14)} 0%, ${base} 46%, ${misturar(base, '#000000', 0.42)} 100%)`
  const usado = c.limite ? Math.min(1, c.comprometido / Number(c.limite)) : null

  return (
    <div
      className={`cartao-brilho relative aspect-[1.586] w-full overflow-hidden rounded-[22px] ${textoEscuro ? 'text-[#141210]' : 'text-white'}`}
      style={{ background: fundo, ['--atraso-brilho' as string]: `${brilhoAtraso}s`, boxShadow: '0 1px 0 rgba(255,255,255,0.18) inset, 0 18px 40px -22px rgba(0,0,0,0.55)' }}
    >
      {/* anéis do símbolo */}
      <svg className="pointer-events-none absolute -bottom-[38%] -right-[18%] w-[78%] opacity-[0.13]" viewBox="0 0 200 200" fill="none" aria-hidden>
        {[90, 70, 50, 30].map((r) => <circle key={r} cx="100" cy="100" r={r} stroke="currentColor" strokeWidth="1.6" />)}
        <circle cx="100" cy="100" r="90" stroke="currentColor" strokeWidth="9" strokeDasharray="425 140" strokeLinecap="round" transform="rotate(48 100 100)" />
      </svg>

      <div className="relative flex h-full flex-col p-[18px]">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="truncate text-[18px] font-semibold tracking-tight">{c.nome}</p>
            <p className="mt-0.5 font-mono text-[12px] tracking-[0.12em] opacity-70">{c.final ? `•••• ${c.final}` : `fecha dia ${c.dia_fechamento}`}</p>
          </div>
          <div className="text-right">
            <Dinheiro valor={c.aberta.total} className="text-[19px] font-semibold" />
            <p className="text-[11.5px] font-medium opacity-70">fatura aberta</p>
          </div>
        </div>

        {c.fechada && (
          <div className="mt-3 self-start rounded-full px-3 py-1.5 text-[12.5px] font-semibold backdrop-blur-md" style={{ background: textoEscuro ? 'rgba(0,0,0,0.08)' : 'rgba(255,255,255,0.16)' }}>
            Fechada: <Dinheiro valor={c.fechada.em_aberto} className="text-[13px]" /> · vence {dataCurta(c.fechada.vencimento)}
          </div>
        )}

        <div className="mt-auto">
          {usado != null ? (
            <>
              <div className="mb-1.5 flex items-baseline justify-between text-[12px] font-medium">
                <span className="opacity-75">Disponível <Dinheiro valor={c.disponivel} className="text-[13px] font-semibold opacity-100" centavos={false} /></span>
                <span className="opacity-60">vence {dataCurta(c.aberta.vencimento)}</span>
              </div>
              <div className="h-[5px] overflow-hidden rounded-full" style={{ background: textoEscuro ? 'rgba(0,0,0,0.12)' : 'rgba(255,255,255,0.2)' }}>
                <div className="h-full rounded-full" style={{ width: `${Math.max(2, usado * 100)}%`, background: textoEscuro ? '#141210' : '#ffffff' }} />
              </div>
            </>
          ) : (
            <p className="text-[12.5px] font-medium opacity-70">fecha {dataCurta(c.aberta.fechamento)} · vence {dataCurta(c.aberta.vencimento)}</p>
          )}
        </div>
      </div>
    </div>
  )
}
