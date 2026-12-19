import { useQuery } from '@tanstack/react-query'
import { useSyncExternalStore } from 'react'
import { useSessao } from './sessao'
import { supabase } from './supabase'

// Consultas dos painéis de resultados. Tudo passa pelo RLS: cada papel só recebe o que pode ver.

export type Sigla = 'CNCA' | 'SEA' | 'FLUENCIA' | 'SISPAE' | 'SAEB' | 'IDEB'
export type Escola = { id: string; nome: string; codigo_inep: string | null; localizacao: string | null }
export type Ponto = Escola & { valor: number }
type Dist = Record<string, number> | null

// Ordem dos níveis como vêm das fontes oficiais (do mais baixo ao mais alto)
export const NIVEIS = {
  escrita: ['Pré-silábico', 'Silábico', 'Silábico-alfabético', 'Alfabético'],
  leitura: ['Não leu', 'Leu palavras', 'Leu frases', 'Leu o texto'],
  fluencia: ['Pré-leitor 1', 'Pré-leitor 2', 'Pré-leitor 3', 'Pré-leitor 4', 'Leitor iniciante', 'Leitor fluente'],
  padrao: ['Abaixo do Básico', 'Básico', 'Adequado', 'Avançado'],
} as const

export const COMPONENTES: Record<string, string> = {
  lp_escrita_leitura: 'Língua Portuguesa · escrita e leitura',
  lp_leitura: 'Língua Portuguesa · leitura',
  lingua_portuguesa: 'Língua Portuguesa',
  matematica: 'Matemática',
  escrita: 'Escrita',
  leitura: 'Leitura',
}

export const vetor = (d: Dist, niveis: readonly string[]) => niveis.map((n) => d?.[n] ?? 0)
export const somar = (lista: number[][], n: number) => lista.reduce((acc, v) => acc.map((x, i) => x + (v[i] ?? 0)), Array<number>(n).fill(0))
export const media = (v: number[]) => (v.length ? v.reduce((a, b) => a + b, 0) / v.length : 0)

// "2025-08" → "ago/2025"; "2025-Entrada" → "Entrada 2025"
export function rotuloEdicao(e: string) {
  const m = e.match(/^(\d{4})-(\d{2})$/)
  if (m) return new Date(+m[1]!, +m[2]! - 1, 1).toLocaleDateString('pt-BR', { month: 'short', year: 'numeric' }).replace('. de ', '/')
  const f = e.match(/^(\d{4})-(.+)$/)
  return f ? `${f[2]} ${f[1]}` : e
}

// Município que o dono escolheu abrir (fica no navegador)
const CHAVE_FOCO = 'municipio-foco'
const avisos = new Set<() => void>()
export function escolherMunicipio(id: string) {
  localStorage.setItem(CHAVE_FOCO, id)
  avisos.forEach((f) => f())
}
const useFocoDono = () => useSyncExternalStore((f) => (avisos.add(f), () => avisos.delete(f)), () => localStorage.getItem(CHAVE_FOCO))

// Município em foco: o do token; o dono escolhe qual abrir (padrão: o primeiro da lista).
export function useMunicipio() {
  const { claims } = useSessao()
  const foco = useFocoDono()
  const alvo = claims?.municipioId ?? foco
  return useQuery({
    queryKey: ['municipio-foco', alvo],
    enabled: !!claims,
    queryFn: async () => {
      let q = supabase.from('municipios').select('id, nome, uf').order('nome').limit(1)
      if (alvo) q = q.eq('id', alvo)
      const { data, error } = await q.maybeSingle()
      if (error) throw error
      // Foco guardado de um município que não existe mais: volta para o primeiro da lista
      if (!data && alvo && !claims?.municipioId) {
        const primeiro = await supabase.from('municipios').select('id, nome, uf').order('nome').limit(1).maybeSingle()
        if (primeiro.error) throw primeiro.error
        return primeiro.data
      }
      return data
    },
  })
}

export function useEscolas() {
  const m = useMunicipio().data?.id
  return useQuery({
    queryKey: ['escolas-resultados', m],
    enabled: !!m,
    queryFn: async () => {
      const { data, error } = await supabase.from('escolas').select('id, nome, codigo_inep, localizacao').eq('municipio_id', m!).order('nome')
      if (error) throw error
      return data as Escola[]
    },
  })
}

// Resultados por escola de uma avaliação (filtro opcional por ano escolar e componente)
export function useResultadosEscola(sigla: Sigla, filtro: { ano?: number; componente?: string } = {}) {
  const m = useMunicipio().data?.id
  return useQuery({
    queryKey: ['resultados-escola', m, sigla, filtro],
    enabled: !!m,
    queryFn: async () => {
      let q = supabase
        .from('resultados_escola')
        .select('edicao, ano_letivo, componente, ano_escolar, participantes, media_proficiencia, valor, distribuicao_niveis, escola:escolas!inner(id, nome, codigo_inep, localizacao), avaliacao:avaliacoes!inner(sigla)')
        .eq('municipio_id', m!)
        .eq('avaliacao.sigla', sigla)
      if (filtro.ano) q = q.eq('ano_escolar', filtro.ano)
      if (filtro.componente) q = q.eq('componente', filtro.componente)
      // A API devolve no máximo 1.000 linhas por vez: busca em páginas
      q = q.order('edicao').order('escola_id')
      const linhas = []
      for (let de = 0; ; de += 1000) {
        const { data, error } = await q.range(de, de + 999)
        if (error) throw error
        linhas.push(...data)
        if (data.length < 1000) break
      }
      return linhas.map((r) => ({ ...r, distribuicao_niveis: r.distribuicao_niveis as Dist }))
    },
  })
}

// Resultado oficial do município (ICA, IDEB, SAEB, SisPAE, fluência)
export function useResultadosRede(sigla: Sigla) {
  const m = useMunicipio().data?.id
  return useQuery({
    queryKey: ['resultados-rede', m, sigla],
    enabled: !!m,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('resultados_rede')
        .select('edicao, ano_letivo, componente, ano_escolar, participantes, percentual_avaliados, media_proficiencia, valor, distribuicao_niveis, avaliacao:avaliacoes!inner(sigla)')
        .eq('municipio_id', m!)
        .eq('avaliacao.sigla', sigla)
        .order('edicao')
      if (error) throw error
      return data.map((r) => ({ ...r, distribuicao_niveis: r.distribuicao_niveis as Dist }))
    },
  })
}

// Metas da rede (escola nula) de uma avaliação, por ano
export function useMetasRede(sigla: Sigla) {
  const m = useMunicipio().data?.id
  return useQuery({
    queryKey: ['metas-rede', m, sigla],
    enabled: !!m,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('metas')
        .select('ano_letivo, ano_escolar, componente, valor_meta, avaliacao:avaliacoes!inner(sigla)')
        .eq('municipio_id', m!)
        .is('escola_id', null)
        .eq('avaliacao.sigla', sigla)
        .order('ano_letivo')
      if (error) throw error
      return data
    },
  })
}

// Edições distintas em ordem cronológica
export const edicoes = (linhas: { edicao: string }[] | undefined) => [...new Set((linhas ?? []).map((l) => l.edicao))].sort()
