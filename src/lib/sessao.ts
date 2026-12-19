import { useQuery } from '@tanstack/react-query'
import { useEffect, useState } from 'react'
import type { Session } from '@supabase/supabase-js'
import { lerClaims, supabase } from './supabase'

// Sessão + claims do JWT (papel, município, segmento, escola).
export function useSessao() {
  const [sessao, setSessao] = useState<Session | null>(null)
  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setSessao(data.session))
    const { data } = supabase.auth.onAuthStateChange((_e, s) => setSessao(s))
    return () => data.subscription.unsubscribe()
  }, [])
  return { sessao, claims: sessao ? lerClaims(sessao.access_token) : null }
}

// Nome salvo nas configurações (null enquanto a pessoa não preencher)
export function useMeuNome(id?: string) {
  return useQuery({
    queryKey: ['meu-nome', id],
    enabled: !!id,
    queryFn: async () => (await supabase.from('membros').select('nome').eq('user_id', id!).maybeSingle()).data?.nome ?? null,
  }).data ?? undefined
}
