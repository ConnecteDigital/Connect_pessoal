import { createClient } from '@supabase/supabase-js'
import type { Database } from '@/lib/database.types'
import { SUPABASE_URL } from './config'

/**
 * Cliente com a service_role: ignora a RLS. SÓ no servidor, em rotas que se
 * autenticam sozinhas (ex.: o cron dos avisos). Nunca importar em componente.
 */
export function createAdminClient() {
  const chave = process.env.SUPABASE_SERVICE_ROLE_KEY
  if (!chave) throw new Error('Falta SUPABASE_SERVICE_ROLE_KEY')
  return createClient<Database>(SUPABASE_URL, chave, { auth: { persistSession: false, autoRefreshToken: false } })
}
