import { useQuery } from '@tanstack/react-query'
import { useMunicipio } from './dados'
import type { Tables } from './database.types'
import { supabase } from './supabase'

export type RendTurma = Tables<'rendimento_turmas'>
export type RendComp = Tables<'rendimento_componentes'>

export const COMPONENTES: Record<string, string> = {
  lingua_portuguesa: 'Língua Portuguesa', matematica: 'Matemática', ciencias: 'Ciências', historia: 'História', geografia: 'Geografia',
  ingles: 'Inglês', arte: 'Arte', educacao_fisica: 'Educação Física', ensino_religioso: 'Ensino Religioso',
}
export const PERIODOS: Record<number, string> = { 1: '1º bimestre', 2: '2º bimestre', 3: '3º bimestre', 4: '4º bimestre', 5: 'Resultado final' }

// Rendimento do 6º ao 9º de alguns anos letivos (para comparar com o anterior)
export function useRendimento(anos: number[]) {
  const m = useMunicipio().data?.id
  return useQuery({
    queryKey: ['rendimento', m, anos], enabled: !!m,
    queryFn: async () => {
      const [t, c] = await Promise.all([
        supabase.from('rendimento_turmas').select('*').eq('municipio_id', m!).eq('segmento', 'anos_finais').in('ano_letivo', anos).limit(5000),
        supabase.from('rendimento_componentes').select('*').eq('municipio_id', m!).eq('segmento', 'anos_finais').in('ano_letivo', anos).limit(10000),
      ])
      if (t.error) throw t.error
      if (c.error) throw c.error
      return { turmas: t.data, comps: c.data }
    },
  })
}

// Taxas (%) de um conjunto de turmas; aprovação/reprovação/abandono sobre quem ficou (sem transferidos)
export function taxas(l: RendTurma[]) {
  if (!l.length) return undefined
  const s = (k: keyof Pick<RendTurma, 'matriculados' | 'aprovados' | 'reprovados' | 'recuperacao' | 'abandono' | 'transferidos' | 'distorcao'>) => l.reduce((a, r) => a + r[k], 0)
  const mat = s('matriculados'), base = Math.max(1, mat - s('transferidos'))
  return {
    matriculados: mat, transferidos: s('transferidos'),
    aprovacao: (s('aprovados') / base) * 100, reprovacao: (s('reprovados') / base) * 100, abandono: (s('abandono') / base) * 100,
    recuperacao: (s('recuperacao') / mat) * 100, distorcao: (s('distorcao') / mat) * 100,
  }
}

// Média ponderada e % abaixo da média de um conjunto de lançamentos por componente
export function notas(l: RendComp[]) {
  const av = l.reduce((a, r) => a + r.avaliados, 0)
  if (!av) return undefined
  const comMedia = l.filter((r) => r.media != null)
  const pesoMedia = comMedia.reduce((a, r) => a + r.avaliados, 0)
  return {
    media: pesoMedia ? comMedia.reduce((a, r) => a + Number(r.media) * r.avaliados, 0) / pesoMedia : undefined,
    abaixo: (l.reduce((a, r) => a + r.abaixo_media, 0) / av) * 100,
  }
}

// ---------------------------------------------------------------------
// Colagem da planilha (tabulação ou ponto e vírgula)
// ---------------------------------------------------------------------
const colunas = (l: string) => l.split(/\t|;/).map((c) => c.trim())
const linhasDe = (t: string) => t.split(/\r?\n/).map((l) => l.trim()).filter(Boolean)
const inteiro = (v = '') => (/^\d{1,3}$/.test(v) ? Number(v) : v === '' ? 0 : NaN)
const sem = (v: string) => v.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z ]/g, ' ').replace(/\s+/g, ' ').trim()
// Ano pela coluna ou pelo primeiro número do nome da turma ("9º A" → 9)
const anoDe = (ano: string, turma: string) => Number((ano || turma).match(/\d/)?.[0] ?? NaN)

const NOMES_COMP: [RegExp, string][] = [
  [/^(lp|l port|portugues|lingua portuguesa)$/, 'lingua_portuguesa'], [/^(mat|matematica)$/, 'matematica'], [/^(cie|ciencias?)$/, 'ciencias'],
  [/^(hist|historia)$/, 'historia'], [/^(geo|geografia)$/, 'geografia'], [/^(ing|ingles|lingua inglesa)$/, 'ingles'], [/^artes?$/, 'arte'],
  [/^(ef|ed fisica|educacao fisica)$/, 'educacao_fisica'], [/^(er|ensino religioso|religiao)$/, 'ensino_religioso'],
]

// Turma | Ano | Matriculados | Aprovados | Reprovados | Recuperação | Abandono | Transferidos | Distorção
export function lerRendimento(texto: string) {
  const ok: { turma: string; ano_escolar: number; matriculados: number; aprovados: number; reprovados: number; recuperacao: number; abandono: number; transferidos: number; distorcao: number }[] = []
  const erros: string[] = []
  linhasDe(texto).forEach((l, i) => {
    const [turma = '', ano = '', ...n] = colunas(l)
    if (i === 0 && /turma/i.test(turma)) return // cabeçalho
    const [matriculados, aprovados, reprovados, recuperacao, abandono, transferidos, distorcao] = [0, 1, 2, 3, 4, 5, 6].map((k) => inteiro(n[k]))
    const a = anoDe(ano, turma)
    const r = { turma: turma.slice(0, 40), ano_escolar: a, matriculados: matriculados!, aprovados: aprovados!, reprovados: reprovados!, recuperacao: recuperacao!, abandono: abandono!, transferidos: transferidos!, distorcao: distorcao! }
    const valido = turma && a >= 6 && a <= 9 && Object.values(r).every((v) => v === r.turma || Number.isFinite(v)) && r.matriculados > 0
      && r.aprovados + r.reprovados + r.abandono + r.transferidos <= r.matriculados && r.recuperacao <= r.matriculados && r.distorcao <= r.matriculados
    if (valido) ok.push(r)
    else erros.push(`Linha ${i + 1}`)
  })
  return { ok, erros }
}

// Turma | Ano | Componente | Média | Avaliados | Abaixo da média
export function lerNotas(texto: string) {
  const ok: { turma: string; ano_escolar: number; componente: string; media: number | null; avaliados: number; abaixo_media: number }[] = []
  const erros: string[] = []
  linhasDe(texto).forEach((l, i) => {
    const [turma = '', ano = '', comp = '', media = '', avaliados = '', abaixo = ''] = colunas(l)
    if (i === 0 && /turma/i.test(turma)) return
    const componente = NOMES_COMP.find(([re]) => re.test(sem(comp)))?.[1]
    const m = media === '' ? null : Number(media.replace(',', '.'))
    const r = { turma: turma.slice(0, 40), ano_escolar: anoDe(ano, turma), componente: componente ?? '', media: m, avaliados: inteiro(avaliados), abaixo_media: inteiro(abaixo) }
    if (turma && componente && r.ano_escolar >= 6 && r.ano_escolar <= 9 && (m === null || (m >= 0 && m <= 10)) && r.avaliados > 0 && r.abaixo_media >= 0 && r.abaixo_media <= r.avaliados) ok.push(r)
    else erros.push(`Linha ${i + 1}`)
  })
  return { ok, erros }
}
