import { useQuery } from '@tanstack/react-query'
import { coresNiveis, fmtInt } from '@/components/carta/escala'
import { PERIODOS, unid, type Indicador, type Lancamento } from '@/components/carta/metas'
import type { Tables } from './database.types'
import { useMunicipio } from './dados'
import { useSessao } from './sessao'
import { supabase } from './supabase'

export type ResultadoHabilidade = Tables<'habilidades_resultados'>
export type Ficha = Tables<'escola_fichas'>

export const AVALIACOES_AF: Record<string, string> = { diagnostica: 'Avaliação diagnóstica', caed: 'CAEd', simulado: 'Simulado SAEB', saeb: 'SAEB' }
export const COMPONENTES_AF: Record<string, string> = { lingua_portuguesa: 'Língua Portuguesa', matematica: 'Matemática' }
export const ANOS_AF = [6, 7, 8, 9]

// Faixas do mapa de habilidades (% de acerto). Ajustáveis conforme o protocolo da rede.
const [c1, c2, c3, c4] = coresNiveis(4)
export const FAIXAS_AF = [
  { nome: 'Crítico', ate: 40, cor: c1! },
  { nome: 'Atenção', ate: 60, cor: c2! },
  { nome: 'Intermediário', ate: 75, cor: c3! },
  { nome: 'Adequado', ate: 101, cor: c4! },
]
export const faixaAf = (pct: number) => FAIXAS_AF.find((f) => pct < f.ate)!

// Todos os resultados por habilidade do município (o banco já filtra o que cada um pode ver)
export function useHabilidades() {
  const m = useMunicipio().data?.id
  return useQuery({
    queryKey: ['habilidades', m],
    enabled: !!m,
    queryFn: async () => {
      const linhas: ResultadoHabilidade[] = []
      for (let de = 0; ; de += 1000) {
        const { data, error } = await supabase.from('habilidades_resultados').select('*').eq('municipio_id', m!).order('id').range(de, de + 999)
        if (error) throw error
        linhas.push(...data)
        if (data.length < 1000) break
      }
      return linhas
    },
  })
}

export function useFichas() {
  const m = useMunicipio().data?.id
  return useQuery({
    queryKey: ['fichas', m],
    enabled: !!m,
    queryFn: async () => {
      const { data, error } = await supabase.from('escola_fichas').select('*').eq('municipio_id', m!).eq('segmento', 'anos_finais')
      if (error) throw error
      return data
    },
  })
}

// Escolas que atendem o 6º ao 9º (o diretor vê só a dele)
export function useEscolasAf() {
  const m = useMunicipio().data?.id
  const { claims } = useSessao()
  const escolaDiretor = claims?.papel === 'diretor' ? claims.escolaId : undefined
  return useQuery({
    queryKey: ['escolas-af', m, escolaDiretor],
    enabled: !!m,
    queryFn: async () => {
      let q = supabase.from('escolas').select('id, nome, codigo_inep, localizacao')
        .eq('municipio_id', m!).eq('ativa', true).contains('segmentos', ['anos_finais']).order('nome')
      if (escolaDiretor) q = q.eq('id', escolaDiretor)
      const { data, error } = await q
      if (error) throw error
      return data
    },
  })
}

// Indicadores do 6º ao 9º no ano (frequência, participação familiar...) com os lançamentos das escolas
export function useIndicadoresAf(ano = new Date().getFullYear()) {
  const m = useMunicipio().data?.id
  return useQuery({
    queryKey: ['indicadores-af', m, ano],
    enabled: !!m,
    queryFn: async () => {
      const ind = await supabase.from('indicadores').select('*').eq('municipio_id', m!).eq('segmento', 'anos_finais').eq('ano_letivo', ano).order('criado_em')
      if (ind.error) throw ind.error
      if (!ind.data.length) return { indicadores: [], lancamentos: [] }
      const lanc = await supabase.from('lancamentos').select('*').in('indicador_id', ind.data.map((i) => i.id))
      if (lanc.error) throw lanc.error
      return { indicadores: ind.data, lancamentos: lanc.data }
    },
  })
}

// Indicadores que o documento da coordenação pede no painel (a coordenação ajusta depois em Indicadores e metas)
export const INDICADORES_SUGERIDOS = [
  { titulo: 'Frequência geral', unidade: '%', valor_meta: 90, descricao: 'Presenças ÷ aulas previstas no bimestre, todas as turmas do 6º ao 9º.' },
  { titulo: 'Alunos em risco de abandono', unidade: 'número', valor_meta: 0, descricao: 'Estudantes com 5 ou mais faltas consecutivas ou frequência abaixo de 75%.' },
  { titulo: 'Participação familiar', unidade: '%', valor_meta: 60, descricao: 'Responsáveis presentes na reunião do bimestre ÷ estudantes matriculados.' },
  { titulo: 'Ações pedagógicas realizadas', unidade: '%', valor_meta: 100, descricao: 'Ações do plano previstas para o bimestre que foram feitas.' },
  { titulo: 'Relatórios pendentes', unidade: 'número', valor_meta: 0, descricao: 'Relatórios pedidos pela SEMED ainda não entregues.' },
]

// Média de acerto por edição e componente (para a curva de evolução)
export function evolucaoAf(linhas: ResultadoHabilidade[]) {
  return edicoesAf(linhas).map((e) => {
    const da = linhas.filter((r) => chaveEdicao(r) === e.chave)
    const media = (c: string) => { const m = mapaHabilidades(da.filter((r) => r.componente === c)); return m.length ? +(m.reduce((a, h) => a + h.percentual, 0) / m.length).toFixed(1) : undefined }
    return { edicao: e.bimestre ? `${e.bimestre}º bim.` : e.edicao, lp: media('lingua_portuguesa'), mt: media('matematica') }
  })
}

// Edição = avaliação + nome + ano; ordenada pelo bimestre e pelo nome
export type Edicao = { chave: string; avaliacao: string; edicao: string; ano_letivo: number; bimestre: number | null }
export const chaveEdicao = (r: Pick<ResultadoHabilidade, 'avaliacao' | 'edicao' | 'ano_letivo'>) => `${r.ano_letivo}|${r.avaliacao}|${r.edicao}`
export function edicoesAf(linhas: ResultadoHabilidade[]): Edicao[] {
  const mapa = new Map<string, Edicao>()
  for (const r of linhas) mapa.set(chaveEdicao(r), { chave: chaveEdicao(r), avaliacao: r.avaliacao, edicao: r.edicao, ano_letivo: r.ano_letivo, bimestre: r.bimestre })
  return [...mapa.values()].sort((a, b) => a.ano_letivo - b.ano_letivo || (a.bimestre ?? 9) - (b.bimestre ?? 9) || a.edicao.localeCompare(b.edicao, 'pt-BR', { numeric: true }))
}
export const nomeEdicao = (e: Edicao) => `${e.edicao} · ${AVALIACOES_AF[e.avaliacao]} ${e.ano_letivo}`

// Média por habilidade (ponderada pelos participantes quando informados)
export function mapaHabilidades(linhas: ResultadoHabilidade[]) {
  const acc = new Map<string, { soma: number; peso: number; descricao: string | null; escolas: number }>()
  for (const r of linhas) {
    const p = r.participantes || 1
    const a = acc.get(r.habilidade) ?? { soma: 0, peso: 0, descricao: r.descricao, escolas: 0 }
    a.soma += Number(r.percentual) * p
    a.peso += p
    a.escolas += 1
    a.descricao ??= r.descricao
    acc.set(r.habilidade, a)
  }
  return [...acc.entries()]
    .map(([habilidade, a]) => ({ habilidade, percentual: a.soma / a.peso, descricao: a.descricao, escolas: a.escolas }))
    .sort((a, b) => a.habilidade.localeCompare(b.habilidade, 'pt-BR', { numeric: true }))
}

// Linhas coladas do Excel: "H1  82" ou "H1;82;descrição" (tab, ; ou espaço)
export function lerColagem(texto: string) {
  const linhas: { habilidade: string; percentual: number; descricao: string | null }[] = []
  const erros: string[] = []
  texto.split(/\r?\n/).forEach((bruta, i) => {
    const l = bruta.trim()
    if (!l) return
    const m = l.match(/^([A-Za-z]{1,3}\s?\d{1,3}[A-Za-z]?)[\t;,\s]+(\d{1,3}(?:[.,]\d+)?)\s*%?(?:[\t;]+(.*))?$/)
    const pct = m ? Number(m[2]!.replace(',', '.')) : NaN
    if (!m || pct > 100) return erros.push(`Linha ${i + 1}: "${l.slice(0, 40)}"`)
    linhas.push({ habilidade: m[1]!.replace(/\s/g, '').toUpperCase(), percentual: pct, descricao: m[3]?.trim().slice(0, 300) || null })
  })
  return { linhas, erros }
}

// Último período lançado de um indicador: média das escolas (ou o valor de uma escola)
export function resumoIndicador(ind: Indicador, lancamentos: Lancamento[], escola?: string) {
  const doInd = lancamentos.filter((l) => l.indicador_id === ind.id && (!escola || l.escola_id === escola))
  const ultimo = Math.max(0, ...doInd.map((l) => l.periodo))
  const no = doInd.filter((l) => l.periodo === ultimo)
  const valor = no.length ? no.reduce((a, l) => a + Number(l.valor), 0) / no.length : undefined
  // Para "número" (ex.: alunos em risco) a rede soma; para % faz a média
  const total = ind.unidade === 'número' && !escola && no.length ? no.reduce((a, l) => a + Number(l.valor), 0) : valor
  const menorMelhor = ind.unidade === 'número' && Number(ind.valor_meta) === 0
  return { valor: total, periodo: ultimo ? PERIODOS[ind.periodicidade]?.[ultimo - 1] : undefined, escolas: no.length, menorMelhor }
}

// Valor de indicador para exibir: contagem sem casas decimais
export const valorInd = (v: number, unidade: string) => (unidade === 'número' ? fmtInt(Math.round(v)) : unid(v, unidade))
