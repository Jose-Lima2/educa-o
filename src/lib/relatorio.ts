import type { SupabaseClient } from '@supabase/supabase-js'
import { useQuery } from '@tanstack/react-query'
import { fmt } from '@/components/carta/escala'
import { ACOES, MOTIVOS, type Config } from './alunos'
import { AVALIACOES_AF } from './anos-finais'
import { useMunicipio } from './dados'
import { COMPONENTES, notas, PERIODOS, taxas } from './rendimento'
import { supabase } from './supabase'

// Uma seção do relatório: indicadores-resumo, uma tabela opcional e barras opcionais (só na tela/PDF)
export type Secao = {
  titulo: string
  resumo: [string, string][]
  tabela?: { colunas: string[]; linhas: (string | number)[][] }
  barras?: { rotulo: string; valor: number }[]
  nota?: string
  // Texto corrido (ex.: análise do assistente de IA)
  texto?: string
}
export type TipoPeriodo = 'mes' | 'bimestre' | 'semestre' | 'anual'

const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro']

// Período → datas e bimestres. Bimestres do relatório: jan–mar, abr–jun, jul–set, out–dez.
export function intervalo(tipo: TipoPeriodo, ano: number, n: number) {
  const ultimoDia = (m: number) => new Date(ano, m, 0).getDate()
  const faixa = (m1: number, m2: number) => ({ de: `${ano}-${String(m1).padStart(2, '0')}-01`, ate: `${ano}-${String(m2).padStart(2, '0')}-${ultimoDia(m2)}` })
  if (tipo === 'mes') return { ...faixa(n, n), bimestres: [Math.ceil(n / 3)], nome: `${MESES[n - 1]} de ${ano}` }
  if (tipo === 'bimestre') return { ...faixa(n * 3 - 2, n * 3), bimestres: [n], nome: `${n}º bimestre de ${ano}` }
  if (tipo === 'semestre') return { ...faixa(n * 6 - 5, n * 6), bimestres: n === 1 ? [1, 2] : [3, 4], nome: `${n}º semestre de ${ano}` }
  return { ...faixa(1, 12), bimestres: [1, 2, 3, 4, 5], nome: `ano letivo de ${ano}` }
}
export type Intervalo = ReturnType<typeof intervalo>

// Tudo o que o 6º ao 9º lançou no ano (o relatório só lê o que já existe)
export function useDadosRelatorio(ano: number) {
  const m = useMunicipio().data?.id
  return useQuery({
    queryKey: ['relatorio', m, ano], enabled: !!m,
    queryFn: async () => {
      // Leitura genérica (o resultado é tipado em Dados logo abaixo)
      const af = (t: string) => (supabase as unknown as SupabaseClient).from(t).select('*').eq('municipio_id', m!).eq('segmento', 'anos_finais')
      const r = await Promise.all([
        supabase.from('alunos').select('id, escola_id').eq('municipio_id', m!).gte('ano_escolar_atual', 6).limit(20000),
        af('frequencias').eq('ano_letivo', ano).limit(80000),
        supabase.from('busca_ativa').select('escola_id, status, motivo, aberto_em, retorno_em, acoes:busca_ativa_acoes(tipo, data)').eq('municipio_id', m!).eq('segmento', 'anos_finais').gte('aberto_em', `${ano - 1}-01-01`).limit(5000),
        af('familia_registros').gte('data', `${ano}-01-01`).lte('data', `${ano}-12-31`).limit(10000),
        af('inclusao_registros').eq('ano_letivo', ano),
        af('rendimento_turmas').eq('ano_letivo', ano).limit(5000),
        af('rendimento_componentes').eq('ano_letivo', ano).limit(10000),
        af('habilidades_resultados').eq('ano_letivo', ano).limit(20000),
        af('gestao_registros').gte('referencia', `${ano}-01-01`).lte('referencia', `${ano}-12-31`).limit(5000),
        af('solicitacoes').gte('criado_em', `${ano}-01-01`).lte('criado_em', `${ano}-12-31T23:59:59`).limit(5000),
        af('planejamentos').eq('ano_letivo', ano).limit(2000),
        af('planejamento_execucao').limit(20000),
      ])
      const erro = r.find((x) => x.error)?.error
      if (erro) throw erro
      const [alunos, freq, casos, familia, inclusao, rendT, rendC, habil, gestao, solic, planos, exec] = r.map((x) => x.data ?? [])
      return { alunos, freq, casos, familia, inclusao, rendT, rendC, habil, gestao, solic, planos, exec } as unknown as Dados
    },
  })
}

type Linha = Record<string, unknown>
type Dados = {
  alunos: { id: string; escola_id: string }[]
  freq: { aluno_id: string; escola_id: string; bimestre: number; aulas: number | null; faltas: number; faltas_consecutivas: number }[]
  casos: { escola_id: string; status: string; motivo: string | null; aberto_em: string; retorno_em: string | null; acoes: { tipo: string; data: string }[] }[]
  familia: { escola_id: string; tipo: string; data: string; esperados: number | null; presentes: number | null }[]
  inclusao: (Linha & { escola_id: string; bimestre: number })[]
  rendT: Parameters<typeof taxas>[0]
  rendC: Parameters<typeof notas>[0]
  habil: { escola_id: string; avaliacao: string; edicao: string; bimestre: number | null; componente: string; percentual: number }[]
  gestao: { escola_id: string; tipo: string; referencia: string }[]
  solic: { escola_id: string; status: string; criado_em: string }[]
  planos: { id: string; criado_em: string; titulo: string }[]
  exec: { planejamento_id: string; escola_id: string; situacao: string }[]
}

const pct = (v?: number) => (v === undefined || !Number.isFinite(v) ? '—' : `${fmt(v)}%`)
const conta = <T,>(l: T[], f: (x: T) => boolean) => l.filter(f).length
const naData = (d: string, i: Intervalo) => d.slice(0, 10) >= i.de && d.slice(0, 10) <= i.ate

// Monta as seções do relatório para uma escola (ou a rede, se escola = null)
export function montarRelatorio(d: Dados, i: Intervalo, escolas: { id: string; nome: string }[], escola: string | null, config?: Config): Secao[] {
  const daEsc = <T extends { escola_id: string }>(l: T[]) => (escola ? l.filter((x) => x.escola_id === escola) : l)
  const alvo = escola ? escolas.filter((e) => e.id === escola) : escolas
  const porEscola = !escola && escolas.length > 1
  const ultimoBim = <T extends { bimestre: number | null }>(l: T[]) => Math.max(0, ...l.filter((x) => x.bimestre != null && i.bimestres.includes(x.bimestre)).map((x) => x.bimestre!))
  const secoes: Secao[] = []

  // 1. Frequência e busca ativa
  const freq = daEsc(d.freq).filter((f) => i.bimestres.includes(f.bimestre))
  const freqPct = (l: typeof freq) => {
    const aulas = l.reduce((a, f) => a + (f.aulas ?? 0), 0)
    return aulas ? (1 - l.reduce((a, f) => a + (f.aulas ? f.faltas : 0), 0) / aulas) * 100 : undefined
  }
  const bimF = ultimoBim(freq)
  const ultimos = freq.filter((f) => f.bimestre === bimF)
  const casos = daEsc(d.casos)
  const abertos = casos.filter((c) => naData(c.aberto_em, i))
  const retornos = casos.filter((c) => c.retorno_em && naData(c.retorno_em, i))
  const acoes = casos.flatMap((c) => c.acoes).filter((a) => naData(a.data, i))
  const motivos = Object.entries(MOTIVOS).map(([k, v]) => [v, conta(abertos, (c) => (c.motivo ?? 'nao_identificado') === k)] as const).filter(([, n]) => n)
  secoes.push({
    titulo: 'Frequência e busca ativa',
    resumo: [
      ['Alunos cadastrados', String(daEsc(d.alunos).length)],
      ['Frequência média', pct(freqPct(freq))],
      ...(config ? [[`Alunos com ${config.alerta_intervencao}+ faltas seguidas${bimF ? ` (${bimF}º bim.)` : ''}`, String(conta(ultimos, (f) => f.faltas_consecutivas >= config.alerta_intervencao))] as [string, string]] : []),
      ['Casos de busca ativa abertos', String(abertos.length)],
      ['Alunos que retornaram', String(retornos.length)],
      ['Ações realizadas', acoes.length ? Object.entries(ACOES).map(([k, v]) => [v, conta(acoes, (a) => a.tipo === k)] as const).filter(([, n]) => n).map(([v, n]) => `${v}: ${n}`).join('; ') : '0'],
      ...(motivos.length ? [['Motivos das ausências', motivos.map(([v, n]) => `${v}: ${n}`).join('; ')] as [string, string]] : []),
    ],
    tabela: porEscola ? {
      colunas: ['Escola', 'Alunos', 'Frequência', 'Casos abertos', 'Retornos'],
      linhas: alvo.map((e) => [e.nome, conta(d.alunos, (a) => a.escola_id === e.id), pct(freqPct(freq.filter((f) => f.escola_id === e.id))), conta(abertos, (c) => c.escola_id === e.id), conta(retornos, (c) => c.escola_id === e.id)]),
    } : undefined,
  })

  // 2. Rendimento escolar (período mais recente com dados; no anual, o resultado final)
  const rendT = daEsc(d.rendT)
  const bimR = ultimoBim(rendT)
  const rT = rendT.filter((r) => r.bimestre === bimR)
  const t = taxas(rT)
  secoes.push({
    titulo: 'Rendimento escolar',
    resumo: t ? [
      ['Referência', PERIODOS[bimR] ?? '—'], ['Matrículas', String(t.matriculados)], ['Aprovação', pct(t.aprovacao)], ['Reprovação', pct(t.reprovacao)],
      ['Recuperação', pct(t.recuperacao)], ['Abandono', pct(t.abandono)], ['Transferidos', String(t.transferidos)], ['Distorção idade-série', pct(t.distorcao)],
    ] : [['Situação', 'Sem lançamento no período']],
    tabela: t ? {
      colunas: [porEscola ? 'Escola' : 'Turma', 'Matrículas', 'Aprovação', 'Reprovação', 'Abandono', 'Distorção'],
      linhas: (porEscola ? alvo.map((e) => ({ nome: e.nome, l: rT.filter((r) => r.escola_id === e.id) })) : rT.map((r) => ({ nome: r.turma, l: [r] })))
        .map(({ nome, l }) => { const x = taxas(l); return [nome, x?.matriculados ?? '—', pct(x?.aprovacao), pct(x?.reprovacao), pct(x?.abandono), pct(x?.distorcao)] }),
    } : undefined,
    // Gráfico de aprovação só com as escolas que lançaram
    barras: t && porEscola ? alvo.flatMap((e) => { const x = taxas(rT.filter((r) => r.escola_id === e.id)); return x ? [{ rotulo: `${e.nome} (aprovação)`, valor: x.aprovacao }] : [] }) : undefined,
  })

  // 3. Notas por componente curricular
  const rendC = daEsc(d.rendC)
  const bimC = ultimoBim(rendC)
  const rC = rendC.filter((r) => r.bimestre === bimC)
  const comps = Object.entries(COMPONENTES).map(([k, nome]) => ({ nome, n: notas(rC.filter((r) => r.componente === k)) })).filter((x) => x.n)
  secoes.push({
    titulo: 'Notas por componente curricular',
    resumo: comps.length ? [['Referência', PERIODOS[bimC] ?? '—']] : [['Situação', 'Sem lançamento no período']],
    tabela: comps.length ? { colunas: ['Componente', 'Média', 'Abaixo da média'], linhas: comps.map(({ nome, n }) => [nome, n!.media !== undefined ? fmt(n!.media) : '—', pct(n!.abaixo)]) } : undefined,
    barras: comps.length ? comps.map(({ nome, n }) => ({ rotulo: `${nome} (abaixo da média)`, valor: n!.abaixo })) : undefined,
  })

  // 4. Avaliações externas e habilidades
  const habil = daEsc(d.habil).filter((h) => h.bimestre == null ? i.bimestres.includes(5) || i.bimestres.length > 1 : i.bimestres.includes(h.bimestre))
  const edicoes = [...new Set(habil.map((h) => `${h.avaliacao}|${h.edicao}`))]
  const media = (l: typeof habil) => (l.length ? l.reduce((a, h) => a + h.percentual, 0) / l.length : undefined)
  secoes.push({
    titulo: 'Avaliações externas e habilidades',
    resumo: edicoes.length ? [['Avaliações no período', String(edicoes.length)], ['Acerto médio · Língua Portuguesa', pct(media(habil.filter((h) => h.componente === 'lingua_portuguesa')))], ['Acerto médio · Matemática', pct(media(habil.filter((h) => h.componente === 'matematica')))]] : [['Situação', 'Sem avaliação lançada no período']],
    tabela: edicoes.length ? {
      colunas: ['Avaliação', 'Edição', 'Língua Portuguesa', 'Matemática'],
      linhas: edicoes.map((k) => { const [av, ed] = k.split('|'); const l = habil.filter((h) => h.avaliacao === av && h.edicao === ed); return [AVALIACOES_AF[av!] ?? av!, ed!, pct(media(l.filter((h) => h.componente === 'lingua_portuguesa'))), pct(media(l.filter((h) => h.componente === 'matematica')))] }),
    } : undefined,
  })

  // 5. Participação familiar
  const fam = daEsc(d.familia).filter((f) => naData(f.data, i))
  const presenca = (l: typeof fam) => { const c = l.filter((f) => (f.tipo === 'reuniao' || f.tipo === 'projeto') && f.esperados); const e = c.reduce((a, f) => a + f.esperados!, 0); return e ? (c.reduce((a, f) => a + (f.presentes ?? 0), 0) / e) * 100 : undefined }
  secoes.push({
    titulo: 'Participação familiar',
    resumo: [
      ['Presença das famílias em reuniões e projetos', pct(presenca(fam))], ['Reuniões e projetos', String(conta(fam, (f) => f.tipo === 'reuniao' || f.tipo === 'projeto'))],
      ['Atendimentos e convocações', String(conta(fam, (f) => f.tipo === 'atendimento' || f.tipo === 'convocacao'))], ['Contatos e encaminhamentos', String(conta(fam, (f) => f.tipo === 'contato' || f.tipo === 'encaminhamento'))],
    ],
    tabela: porEscola ? { colunas: ['Escola', 'Registros', 'Presença das famílias'], linhas: alvo.map((e) => { const l = fam.filter((f) => f.escola_id === e.id); return [e.nome, l.length, pct(presenca(l))] }) } : undefined,
  })

  // 6. Inclusão e demandas psicossociais (só números, do bimestre mais recente do período)
  const inc = daEsc(d.inclusao)
  const bimI = ultimoBim(inc)
  const rI = inc.filter((r) => r.bimestre === bimI)
  const soma = (k: string) => rI.reduce((a, r) => a + Number(r[k] ?? 0), 0)
  const CAMPOS: [string, string][] = [['alunos_aee', 'Alunos no AEE'], ['adaptacoes', 'Adaptações pedagógicas'], ['acoes_inclusivas', 'Ações inclusivas'], ['casos_bullying', 'Situações de bullying'], ['casos_violencia', 'Violência escolar'], ['encaminhamentos', 'Encaminhamentos']]
  secoes.push({
    titulo: 'Inclusão e demandas psicossociais',
    resumo: rI.length ? [['Referência', `${bimI}º bimestre`], ...CAMPOS.map(([k, n]) => [n, String(soma(k))] as [string, string])] : [['Situação', 'Sem lançamento no período']],
    nota: 'Somente números institucionais, sem dados pessoais (LGPD).',
  })

  // 7. Gestão pedagógica: duplas gestoras, solicitações e planejamento
  const ges = daEsc(d.gestao).filter((g) => naData(g.referencia, i))
  const sol = daEsc(d.solic).filter((s) => naData(s.criado_em, i))
  const planos = d.planos.filter((p) => naData(p.criado_em, i))
  const exec = d.exec.filter((x) => planos.some((p) => p.id === x.planejamento_id) && (!escola || x.escola_id === escola))
  const esperado = planos.length * alvo.length
  const g = (tipo: string) => conta(ges, (x) => x.tipo === tipo)
  secoes.push({
    titulo: 'Gestão pedagógica',
    resumo: [
      ['Fichas mensais entregues', String(g('ficha_mensal'))], ['Relatórios (mensais e bimestrais)', String(g('relatorio_mensal') + g('relatorio_bimestral'))], ['Atas de reunião', String(g('ata'))],
      ['Visitas técnicas', String(g('visita_tecnica'))], ['Devolutivas pedagógicas', String(g('devolutiva'))], ['Orientações da coordenação', String(g('orientacao'))],
      ['Solicitações à SEMED', `${sol.length} (${conta(sol, (s) => s.status === 'aberta')} aguardando resposta)`],
      ['Planejamentos publicados', String(planos.length)],
      ['Planejamentos recebidos pelas escolas', esperado ? pct((exec.length / esperado) * 100) : '—'],
      ['Planejamentos executados', esperado ? pct((conta(exec, (x) => x.situacao === 'concluido') / esperado) * 100) : '—'],
    ],
    tabela: porEscola ? {
      colunas: ['Escola', 'Fichas', 'Relatórios', 'Atas', 'Visitas', 'Devolutivas', 'Solicitações'],
      linhas: alvo.map((e) => { const l = ges.filter((x) => x.escola_id === e.id); const n = (t: string) => conta(l, (x) => x.tipo === t); return [e.nome, n('ficha_mensal'), n('relatorio_mensal') + n('relatorio_bimestral'), n('ata'), n('visita_tecnica'), n('devolutiva'), conta(sol, (s) => s.escola_id === e.id)] }),
    } : undefined,
  })

  return secoes
}

// ---------------------------------------------------------------------
// Exportação
// ---------------------------------------------------------------------
const esc = (s: string | number) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`)
const nomeArquivo = (titulo: string) => titulo.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 80)

function baixar(blob: Blob, nome: string) {
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = nome
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

// Word abre documentos HTML; o arquivo sai como .doc editável
export function exportarWord(titulo: string, subtitulo: string, secoes: Secao[]) {
  const tabela = (s: Secao) => s.tabela ? `<table border="1" cellspacing="0" cellpadding="4" style="border-collapse:collapse;font-size:10pt"><tr>${s.tabela.colunas.map((c) => `<th style="background:#eef2f7;text-align:left">${esc(c)}</th>`).join('')}</tr>${s.tabela.linhas.map((l) => `<tr>${l.map((v) => `<td>${esc(v)}</td>`).join('')}</tr>`).join('')}</table>` : ''
  const corpo = secoes.map((s) => `<h2>${esc(s.titulo)}</h2><table cellpadding="3" style="font-size:11pt">${s.resumo.map(([k, v]) => `<tr><td>${esc(k)}</td><td><b>${esc(v)}</b></td></tr>`).join('')}</table>${s.tabela ? '<br>' + tabela(s) : ''}${s.nota ? `<p><i>${esc(s.nota)}</i></p>` : ''}${s.texto ? s.texto.split('\n').filter((l) => l.trim()).map((l) => `<p>${esc(l.replace(/\*\*/g, ''))}</p>`).join('') : ''}`).join('')
  const html = `<html><head><meta charset="utf-8"><title>${esc(titulo)}</title><style>body{font-family:Calibri,Arial,sans-serif}h1{font-size:18pt}h2{font-size:14pt;margin-top:18pt}</style></head><body><h1>${esc(titulo)}</h1><p>${esc(subtitulo)}</p>${corpo}</body></html>`
  baixar(new Blob(['﻿', html], { type: 'application/msword' }), `${nomeArquivo(titulo)}.doc`)
}

// Excel: uma aba de resumo e uma aba por tabela
export async function exportarExcel(titulo: string, subtitulo: string, secoes: Secao[]) {
  const { default: writeXlsxFile } = await import('write-excel-file/browser')
  const negrito = (v: string) => ({ value: v, fontWeight: 'bold' as const })
  const resumo = [[negrito(titulo)], [subtitulo], [], ...secoes.flatMap((s) => [[negrito(s.titulo)], ...s.resumo.map(([k, v]) => [k, v]), ...(s.texto ?? '').split('\n').filter((l) => l.trim()).map((l) => [l.replace(/\*\*/g, '')]), []])]
  const abas = secoes.filter((s) => s.tabela).map((s) => ({ sheet: s.titulo.replace(/[[\]:*?/\\]/g, '').slice(0, 31), data: [s.tabela!.colunas.map(negrito), ...s.tabela!.linhas], columns: s.tabela!.colunas.map((_, k) => ({ width: k ? 16 : 44 })) }))
  const blob = await writeXlsxFile([{ sheet: 'Resumo', data: resumo, columns: [{ width: 48 }, { width: 60 }] }, ...abas]).toBlob()
  baixar(blob, `${nomeArquivo(titulo)}.xlsx`)
}
