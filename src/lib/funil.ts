import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import type { Tables, TablesInsert } from './database.types'
import { supabase } from './supabase'

// Funil de vendas do dono: etapas, chance de fechar em cada uma e consultas.

export type Etapa = 'contato' | 'reuniao' | 'proposta' | 'negociacao' | 'fechado' | 'perdido'
export const ETAPAS: { id: Etapa; nome: string; chance: number; cor: string }[] = [
  { id: 'contato', nome: 'Primeiro contato', chance: 0.1, cor: '#8e8e93' },
  { id: 'reuniao', nome: 'Reunião', chance: 0.25, cor: '#5e9eff' },
  { id: 'proposta', nome: 'Proposta enviada', chance: 0.5, cor: '#0071e3' },
  { id: 'negociacao', nome: 'Negociação', chance: 0.75, cor: '#0058b0' },
  { id: 'fechado', nome: 'Fechado', chance: 1, cor: '#30a46c' },
  { id: 'perdido', nome: 'Perdido', chance: 0, cor: 'var(--h-1)' },
]
export const ETAPA = Object.fromEntries(ETAPAS.map((e) => [e.id, e])) as Record<Etapa, (typeof ETAPAS)[number]>

export type Prospeccao = Tables<'prospeccoes'> & { etapa: Etapa; panorama: Pick<Tables<'panorama_pa'>, 'nome' | 'dre' | 'matriculas'> | null }

export function useFunil() {
  return useQuery({
    queryKey: ['funil'],
    queryFn: async () => {
      const { data, error } = await supabase.from('prospeccoes').select('*, panorama:panorama_pa(nome, dre, matriculas)').order('atualizado_em', { ascending: false })
      if (error) throw error
      return data as Prospeccao[]
    },
  })
}

export function useSalvarProspeccao() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async ({ id, ...dados }: Omit<Partial<TablesInsert<'prospeccoes'>>, 'id'> & { id?: number }) => {
      const r = id
        ? await supabase.from('prospeccoes').update(dados).eq('id', id)
        : await supabase.from('prospeccoes').insert(dados as TablesInsert<'prospeccoes'>)
      if (r.error) throw r.error
    },
    onSettled: () => qc.invalidateQueries({ queryKey: ['funil'] }),
  })
}

// Mover de etapa com resposta imediata na tela (desfaz se o banco recusar)
export function useMoverEtapa() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async ({ id, etapa }: { id: number; etapa: Etapa }) => {
      const { error } = await supabase.from('prospeccoes').update({ etapa }).eq('id', id)
      if (error) throw error
    },
    onMutate: async ({ id, etapa }) => {
      await qc.cancelQueries({ queryKey: ['funil'] })
      const antes = qc.getQueryData<Prospeccao[]>(['funil'])
      qc.setQueryData<Prospeccao[]>(['funil'], (l) => l?.map((p) => (p.id === id ? { ...p, etapa } : p)))
      return { antes }
    },
    onError: (_e, _v, ctx) => qc.setQueryData(['funil'], ctx?.antes),
    onSettled: () => qc.invalidateQueries({ queryKey: ['funil'] }),
  })
}

export function useRemoverProspeccao() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (id: number) => {
      const { error } = await supabase.from('prospeccoes').delete().eq('id', id)
      if (error) throw error
    },
    onSettled: () => qc.invalidateQueries({ queryKey: ['funil'] }),
  })
}

// Resumo para os números do topo e da Visão geral
export function resumoFunil(lista: Prospeccao[]) {
  const abertos = lista.filter((p) => p.etapa !== 'fechado' && p.etapa !== 'perdido')
  const valor = (p: Prospeccao) => Number(p.valor_mensal ?? 0)
  const fechados = lista.filter((p) => p.etapa === 'fechado').length
  const perdidos = lista.filter((p) => p.etapa === 'perdido').length
  const hoje = new Date().toISOString().slice(0, 10)
  return {
    abertos: abertos.length,
    emNegociacao: abertos.reduce((a, p) => a + valor(p), 0),
    previsto: abertos.reduce((a, p) => a + valor(p) * ETAPA[p.etapa].chance, 0),
    atrasados: abertos.filter((p) => p.proximo_em && p.proximo_em < hoje).length,
    conversao: fechados + perdidos ? fechados / (fechados + perdidos) : null,
  }
}
