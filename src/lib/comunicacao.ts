import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useMunicipio } from './dados'
import type { Tables } from './database.types'
import { useSessao } from './sessao'
import { supabase, type Papel, type Segmento } from './supabase'

export type Contato = { user_id: string; nome: string | null; papel: Papel; segmento: Segmento | null; escola_id: string | null; telefone: string | null; email: string | null }
export type Comunicado = Tables<'comunicados'> & { leituras: { user_id: string; lido_em: string; resposta: string | null }[] }
export type Tarefa = Tables<'tarefas'> & { reuniao: { titulo: string } | null }
export type Status = Tarefa['status']

export const PUBLICO: Record<string, string> = { todos: 'Toda a equipe', diretores: 'Diretores', coordenadores: 'Coordenadores' }
export const STATUS: Record<string, { nome: string; cor: string }> = {
  a_fazer: { nome: 'A fazer', cor: '#8e8e93' },
  fazendo: { nome: 'Em andamento', cor: '#0066cc' },
  feito: { nome: 'Concluído', cor: '#30a46c' },
}
export const NOME_PAPEL: Record<string, string> = { gerente: 'Gerente de ensino', secretario: 'Secretário(a)', coordenador: 'Coordenação', diretor: 'Direção' }

// Link de WhatsApp a partir do telefone salvo (só dígitos, DDD incluso)
export const whatsapp = (tel: string, texto?: string) => `https://wa.me/55${tel}${texto ? `?text=${encodeURIComponent(texto)}` : ''}`
export const fmtTel = (t: string) => t.replace(/^(\d{2})(\d{4,5})(\d{4})$/, '($1) $2-$3')

// Colegas do município. O dono (sem município no token) lê direto da tabela.
export function useContatos() {
  const { claims } = useSessao()
  const m = useMunicipio().data?.id
  return useQuery({
    queryKey: ['contatos', m, claims?.papel],
    enabled: !!claims && (claims.papel !== 'dono' || !!m),
    queryFn: async (): Promise<Contato[]> => {
      if (claims?.papel === 'dono') {
        const { data, error } = await supabase.from('membros').select('user_id, nome, papel, segmento, escola_id, telefone, email').eq('municipio_id', m!).neq('papel', 'dono')
        if (error) throw error
        return data
      }
      const { data, error } = await supabase.rpc('contatos_rede')
      if (error) throw error
      return data
    },
  })
}

export function useComunicados() {
  const m = useMunicipio().data?.id
  return useQuery({
    queryKey: ['comunicados', m],
    enabled: !!m,
    queryFn: async () => {
      const { data, error } = await supabase.from('comunicados').select('*, leituras:comunicado_leituras(user_id, lido_em, resposta)')
        .eq('municipio_id', m!).order('criado_em', { ascending: false }).limit(100)
      if (error) throw error
      return data as Comunicado[]
    },
  })
}

export function useTarefas() {
  const m = useMunicipio().data?.id
  return useQuery({
    queryKey: ['tarefas', m],
    enabled: !!m,
    queryFn: async () => {
      const { data, error } = await supabase.from('tarefas').select('*, reuniao:agenda(titulo)').eq('municipio_id', m!).order('prazo', { ascending: true, nullsFirst: false })
      if (error) throw error
      return data as Tarefa[]
    },
  })
}

// O responsável (ou quem gere) muda o andamento
export function useAndamento() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async ({ id, status }: { id: string; status: Status }) => {
      const { error } = await supabase.rpc('andamento_tarefa', { p_id: id, p_status: status })
      if (error) throw error
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['tarefas'] }),
  })
}
