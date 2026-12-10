import { useSyncExternalStore } from 'react'

const nada = () => () => {}
/** true só no navegador (depois da hidratação): para portals e APIs do browser. */
export function useMontado() {
  return useSyncExternalStore(nada, () => true, () => false)
}
