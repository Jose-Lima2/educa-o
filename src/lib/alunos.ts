import { useQuery } from '@tanstack/react-query'
import type { Tables } from './database.types'
import { useMunicipio } from './dados'
import { supabase } from './supabase'

export type Turma = Tables<'turmas'>
export type Aluno = Tables<'alunos'>
export type Frequencia = Tables<'frequencias'>
export type Caso = Tables<'busca_ativa'> & { acoes: Tables<'busca_ativa_acoes'>[] }
export type Config = { alerta_preventivo: number; alerta_intervencao: number; frequencia_minima: number }

export const ANO_LETIVO = new Date().getFullYear()
export const TURNOS: Record<string, string> = { manha: 'Manhã', tarde: 'Tarde', noite: 'Noite', integral: 'Integral' }
export const MOTIVOS: Record<string, string> = {
  nao_identificado: 'Ainda não identificado', saude: 'Saúde', trabalho: 'Trabalho', familia: 'Questões familiares', transporte: 'Transporte',
  desinteresse: 'Desinteresse', mudanca: 'Mudança de endereço', violencia: 'Violência', gravidez: 'Gravidez', outro: 'Outro',
}
export const STATUS_CASO: Record<string, { nome: string; cor: string }> = {
  aberto: { nome: 'Aberto', cor: 'var(--h-1)' },
  em_acompanhamento: { nome: 'Em acompanhamento', cor: 'var(--h-2)' },
  retornou: { nome: 'Retornou', cor: 'var(--h-5)' },
  encerrado: { nome: 'Encerrado', cor: '#8e8e93' },
}
export const ACOES: Record<string, string> = {
  contato_familia: 'Contato com a família', visita_domiciliar: 'Visita domiciliar', encaminhamento_psicossocial: 'Encaminhamento psicossocial',
  conselho_tutelar: 'Conselho Tutelar', retorno: 'Retorno à escola', outra: 'Outra ação',
}
export const CORES_ALERTA = { intervencao: 'var(--h-1)', preventivo: 'var(--h-2)' }
const PADRAO: Config = { alerta_preventivo: 3, alerta_intervencao: 5, frequencia_minima: 75 }

// Consulta em páginas de 1.000 linhas (limite da API)
async function tudo<T>(consulta: (de: number, ate: number) => PromiseLike<{ data: T[] | null; error: unknown }>) {
  const linhas: T[] = []
  for (let de = 0; ; de += 1000) {
    const { data, error } = await consulta(de, de + 999)
    if (error) throw error
    linhas.push(...(data ?? []))
    if ((data ?? []).length < 1000) break
  }
  return linhas
}

export function useTurmas() {
  const m = useMunicipio().data?.id
  return useQuery({
    queryKey: ['turmas', m], enabled: !!m,
    queryFn: () => tudo<Turma>((de, ate) => supabase.from('turmas').select('*').eq('municipio_id', m!).eq('ano_letivo', ANO_LETIVO).eq('segmento', 'anos_finais').order('nome').range(de, ate)),
  })
}

export function useAlunos() {
  const m = useMunicipio().data?.id
  return useQuery({
    queryKey: ['alunos', m], enabled: !!m,
    queryFn: () => tudo<Aluno>((de, ate) => supabase.from('alunos').select('*').eq('municipio_id', m!).eq('segmento', 'anos_finais').eq('ativo', true).order('nome').range(de, ate)),
  })
}

export function useFrequencias() {
  const m = useMunicipio().data?.id
  return useQuery({
    queryKey: ['frequencias', m], enabled: !!m,
    queryFn: () => tudo<Frequencia>((de, ate) => supabase.from('frequencias').select('*').eq('municipio_id', m!).eq('segmento', 'anos_finais').eq('ano_letivo', ANO_LETIVO).order('aluno_id').range(de, ate)),
  })
}

export function useConfig() {
  const m = useMunicipio().data?.id
  return useQuery({
    queryKey: ['busca-config', m], enabled: !!m,
    queryFn: async (): Promise<Config> => {
      const { data, error } = await supabase.from('busca_ativa_config').select('*').eq('municipio_id', m!).eq('segmento', 'anos_finais').maybeSingle()
      if (error) throw error
      return data ?? PADRAO
    },
  })
}

export function useCasos() {
  const m = useMunicipio().data?.id
  return useQuery({
    queryKey: ['busca-ativa', m], enabled: !!m,
    queryFn: async () => {
      const { data, error } = await supabase.from('busca_ativa').select('*, acoes:busca_ativa_acoes(*)').eq('municipio_id', m!).eq('segmento', 'anos_finais').order('aberto_em', { ascending: false })
      if (error) throw error
      return data as Caso[]
    },
  })
}

// Última frequência lançada de cada aluno (bimestre mais recente)
export function ultimaFrequencia(freq: Frequencia[]) {
  const mapa = new Map<string, Frequencia>()
  for (const f of freq) { const a = mapa.get(f.aluno_id); if (!a || f.bimestre > a.bimestre) mapa.set(f.aluno_id, f) }
  return mapa
}
export const pctFrequencia = (f?: Frequencia) => (f?.aulas ? ((f.aulas - f.faltas) / f.aulas) * 100 : undefined)

// Nível do alerta: intervenção (vermelho), preventivo (laranja) ou nenhum
export function alerta(f: Frequencia | undefined, c: Config): 'intervencao' | 'preventivo' | null {
  if (!f) return null
  const pct = pctFrequencia(f)
  if (f.faltas_consecutivas >= c.alerta_intervencao) return 'intervencao'
  if (f.faltas_consecutivas >= c.alerta_preventivo || (pct !== undefined && pct < c.frequencia_minima)) return 'preventivo'
  return null
}

// ----- Planilhas coladas (colunas separadas por tab ou ;) -----
const colunas = (l: string) => l.split(/\t|;/).map((c) => c.trim())
const linhasDe = (t: string) => t.split(/\r?\n/).map((l) => l.trim()).filter(Boolean)

// Alunos: Nome | Código | Ano | Turma | Turno | Responsável | Telefone
export function lerAlunos(texto: string) {
  const ok: { nome: string; codigo: string; ano: number; turma: string; turno: string | null; responsavel: string | null; telefone: string | null }[] = []
  const erros: string[] = []
  linhasDe(texto).forEach((l, i) => {
    const [nome = '', codigo = '', ano = '', turma = '', turno = '', resp = '', tel = ''] = colunas(l)
    const a = Number(ano.replace(/\D/g, ''))
    if (i === 0 && /nome/i.test(nome)) return // cabeçalho
    const t = turno.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')
    const telefone = tel.replace(/\D/g, '').replace(/^55(?=\d{10,11}$)/, '')
    if (nome.length < 2 || !codigo || a < 6 || a > 9 || !turma) return erros.push(`Linha ${i + 1}`)
    ok.push({
      nome: nome.slice(0, 160), codigo: codigo.slice(0, 40), ano: a, turma: turma.slice(0, 40),
      turno: t.startsWith('m') ? 'manha' : t.startsWith('t') ? 'tarde' : t.startsWith('n') ? 'noite' : t.startsWith('i') ? 'integral' : null,
      responsavel: resp.slice(0, 160) || null, telefone: /^\d{10,11}$/.test(telefone) ? telefone : null,
    })
  })
  return { ok, erros }
}

// Frequência: Código | Faltas no bimestre | Faltas consecutivas | Aulas previstas (opcional)
export function lerFrequencia(texto: string) {
  const ok: { codigo: string; faltas: number; consecutivas: number; aulas: number | null }[] = []
  const erros: string[] = []
  linhasDe(texto).forEach((l, i) => {
    const [codigo = '', faltas = '', cons = '', aulas = ''] = colunas(l)
    if (i === 0 && /c[oó]d/i.test(codigo)) return
    const n = (s: string) => (/^\d{1,3}$/.test(s) ? Number(s) : NaN)
    const f = n(faltas), c = n(cons || '0'), a = aulas ? n(aulas) : null
    if (!codigo || Number.isNaN(f) || Number.isNaN(c) || (a !== null && (Number.isNaN(a) || f > a))) return erros.push(`Linha ${i + 1}`)
    ok.push({ codigo, faltas: f, consecutivas: c, aulas: a })
  })
  return { ok, erros }
}
