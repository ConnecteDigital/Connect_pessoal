import {
  Baby, BriefcaseBusiness, Bus, Car, CircleEllipsis, CirclePlus, Droplet, Fuel, Gift, GraduationCap, Hammer, HeartPulse,
  House, Landmark, PartyPopper, PawPrint, Receipt, Repeat, Shirt, ShoppingCart, Tag, TrendingUp, Utensils, Wallet, Wifi,
  Wrench, Zap, type LucideIcon,
} from 'lucide-react'

/** Nome do ícone salvo na categoria (banco) → componente. */
export const ICONES: Record<string, LucideIcon> = {
  house: House, zap: Zap, droplet: Droplet, wifi: Wifi, 'shopping-cart': ShoppingCart, utensils: Utensils, fuel: Fuel,
  car: Car, bus: Bus, 'heart-pulse': HeartPulse, 'graduation-cap': GraduationCap, 'party-popper': PartyPopper, shirt: Shirt,
  repeat: Repeat, landmark: Landmark, hammer: Hammer, baby: Baby, 'paw-print': PawPrint, receipt: Receipt, gift: Gift,
  'circle-ellipsis': CircleEllipsis, wallet: Wallet, briefcase: BriefcaseBusiness, wrench: Wrench, tag: Tag,
  'trending-up': TrendingUp, 'circle-plus': CirclePlus,
}

/** Quadradinho arredondado (squircle) com o ícone na cor da categoria. */
export function IconeCategoria({ icone, cor, tamanho = 40, className = '' }: { icone?: string | null; cor?: string | null; tamanho?: number; className?: string }) {
  const Icone = (icone && ICONES[icone]) || Tag
  const c = cor || '#a8a29e'
  return (
    <span
      className={`inline-flex shrink-0 items-center justify-center ${className}`}
      style={{ width: tamanho, height: tamanho, borderRadius: tamanho * 0.32, background: `${c}1f`, color: c }}
      aria-hidden
    >
      <Icone size={tamanho * 0.5} strokeWidth={2.1} />
    </span>
  )
}
