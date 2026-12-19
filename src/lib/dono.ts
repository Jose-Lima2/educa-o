import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { faixa } from '@/components/carta/escala'
import { supabase } from './supabase'

// Dados do painel do dono: panorama do Pará, clientes, contratos, uso e importações.

export type Situacao = 'implantacao' | 'ativo' | 'suspenso' | 'encerrado'
export const SITUACAO: Record<Situacao, { nome: string; cor: string }> = {
  implantacao: { nome: 'Implantação', cor: 'var(--h-3)' },
  ativo: { nome: 'Ativo', cor: 'var(--h-5)' },
  suspenso: { nome: 'Suspenso', cor: 'var(--h-2)' },
  encerrado: { nome: 'Encerrado', cor: 'var(--muted-foreground)' },
}
export const NOME_SELO: Record<string, string> = { ouro: 'Ouro', prata: 'Prata', bronze: 'Bronze', nenhum: 'Sem selo' }
export const COR_SELO: Record<string, string> = { ouro: 'oklch(0.78 0.14 85)', prata: 'oklch(0.7 0.01 240)', bronze: 'oklch(0.6 0.1 50)', nenhum: 'var(--muted)' }

type Serie = Record<string, number>
export type MunicipioPa = {
  codigo_ibge: string
  nome: string
  regiao: string | null
  dre: string | null
  adesao: boolean | null
  matriculas: number | null
  escolas: number | null
  ica: Serie
  metas: Serie
  selo: Record<string, string>
  // derivados
  anoIca?: number
  icaAtual?: number
  metaAtual?: number
  icaInicial?: number
  seloAtual?: string
  cliente?: Cliente
}

// Último valor de uma série {ano: valor}
const ultimo = (s: Serie) => {
  const ano = Math.max(...Object.keys(s).map(Number))
  return Number.isFinite(ano) ? { ano, valor: s[ano]! } : undefined
}

export function usePanorama() {
  return useQuery({
    queryKey: ['panorama-pa'],
    queryFn: async () => {
      const { data, error } = await supabase.from('panorama_pa').select('*').order('nome')
      if (error) throw error
      return data.map((m) => {
        const ica = m.ica as Serie, metas = m.metas as Serie, selo = m.selo as Record<string, string>
        const u = ultimo(ica)
        const anoSelo = Math.max(...Object.keys(selo).map(Number))
        return {
          ...m, ica, metas, selo,
          anoIca: u?.ano, icaAtual: u?.valor, metaAtual: u ? metas[u.ano] : undefined,
          icaInicial: ica[Math.min(...Object.keys(ica).map(Number))],
          seloAtual: Number.isFinite(anoSelo) ? selo[anoSelo] : undefined,
        } as MunicipioPa
      })
    },
  })
}

export type Cliente = Awaited<ReturnType<typeof buscarClientes>>[number]
async function buscarClientes() {
  const [mun, uso] = await Promise.all([
    supabase.from('municipios').select('id, nome, uf, codigo_ibge, ativo, criado_em, escolas(count), contrato:contratos(*)').order('nome'),
    supabase.rpc('uso_municipios'),
  ])
  if (mun.error) throw mun.error
  const usoDe = new Map((uso.data ?? []).map((u) => [u.municipio_id, u]))
  return mun.data.map((m) => {
    const u = usoDe.get(m.id)
    return {
      id: m.id, nome: m.nome, uf: m.uf, codigo_ibge: m.codigo_ibge, criado_em: m.criado_em,
      escolas: m.escolas[0]?.count ?? 0,
      contrato: m.contrato,
      situacao: (m.contrato?.situacao ?? 'implantacao') as Situacao,
      pessoas: Number(u?.pessoas ?? 0), aguardando: Number(u?.aguardando ?? 0), ativos30: Number(u?.ativos_30d ?? 0),
      ultimoAcesso: u?.ultimo_acesso ?? null,
    }
  })
}
export function useClientes() {
  return useQuery({ queryKey: ['dono-clientes'], queryFn: buscarClientes })
}

// Panorama do estado com os clientes marcados
export function usePara() {
  const p = usePanorama()
  const c = useClientes()
  const porIbge = new Map((c.data ?? []).map((x) => [x.codigo_ibge, x]))
  return { carregando: p.isLoading || c.isLoading, municipios: (p.data ?? []).map((m) => ({ ...m, cliente: porIbge.get(m.codigo_ibge) })), clientes: c.data ?? [] }
}

export const faixaIca = (m: MunicipioPa) => (m.icaAtual !== undefined && m.metaAtual !== undefined ? faixa(m.icaAtual, m.metaAtual) : undefined)

export function useImportacoes() {
  return useQuery({
    queryKey: ['importacoes'],
    queryFn: async () => {
      const { data, error } = await supabase.from('importacoes').select('*, municipio:municipios(nome)').order('iniciado_em', { ascending: false }).limit(50)
      if (error) throw error
      return data
    },
  })
}

// Chama a função de importação no servidor (só o dono pode)
export function useImportar() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (corpo: { acao: 'panorama' } | { acao: 'municipio'; codigo_ibge: string }) => {
      const { data, error } = await supabase.functions.invoke('importar', { body: corpo })
      if (error) {
        const detalhe = await (error as { context?: Response }).context?.json?.().catch(() => null)
        throw new Error(detalhe?.erro ?? 'Não foi possível importar agora.')
      }
      return data as { municipio_id: string | null; resumo: Record<string, number> }
    },
    onSettled: () => qc.invalidateQueries(),
  })
}
