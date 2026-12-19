import { createClient } from '@supabase/supabase-js'
import { env } from './env'
import type { Database } from './database.types'

export const supabase = createClient<Database>(env.VITE_SUPABASE_URL, env.VITE_SUPABASE_PUBLISHABLE_KEY, {
  auth: { flowType: 'pkce', persistSession: true, autoRefreshToken: true },
})

export type Papel = Database['public']['Enums']['papel']
export type Segmento = Database['public']['Enums']['segmento']
export type Claims = ReturnType<typeof lerClaims>

// Lê os claims que o hook de token injeta no JWT (municipio, papel, segmento, escola).
export function lerClaims(accessToken: string) {
  const payload = JSON.parse(atob(accessToken.split('.')[1]!.replace(/-/g, '+').replace(/_/g, '/')))
  return {
    papel: payload.papel as Papel | undefined,
    municipioId: payload.municipio_id as string | undefined,
    segmento: payload.segmento as Segmento | undefined,
    escolaId: payload.escola_id as string | undefined,
    escolaSegmentos: (payload.escola_segmentos ?? []) as Segmento[],
  }
}
