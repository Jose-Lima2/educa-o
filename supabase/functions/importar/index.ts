// Importação dos dados públicos do programa Alfabetiza Pará (Power BI), feita pelo dono.
//   { acao: 'panorama' }                        → atualiza o panorama dos 144 municípios do PA
//   { acao: 'municipio', codigo_ibge: '1502939' } → cadastra (se preciso) e importa tudo do município
// Roda no servidor com a chave secreta; só o dono pode chamar.
import { createClient } from 'npm:@supabase/supabase-js@2'
import { abrir, consultar } from './pbi.ts'

const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, {
  auth: { persistSession: false, autoRefreshToken: false },
})
const ORIGENS = (Deno.env.get('ORIGENS_PERMITIDAS') ?? 'http://localhost:5173,http://127.0.0.1:5173,http://localhost:5174')
  .split(',').map((o) => o.trim())

const RELATORIOS = {
  programa: 'b0f602d9-30bd-42c5-b547-893e2e741f56', // adesão, metas ICA, sondagens, formações, selo
  ica: '31e14729-adc0-4bb8-b09f-e47a0ab9c963',      // ICA oficial (MEC)
  ideb: '3971dca0-0ff3-441a-94a1-59113eea5f46',     // IDEB e SAEB
  sispae: 'b5479a9e-da67-404e-a0c8-736437aea3b0',   // SisPAE (CAEd)
  fluencia: 'd72942cb-1726-4c88-8d00-286c8644c4b6', // fluência leitora
}
const MESES = ['JANEIRO', 'FEVEREIRO', 'MARÇO', 'ABRIL', 'MAIO', 'JUNHO', 'JULHO', 'AGOSTO', 'SETEMBRO', 'OUTUBRO', 'NOVEMBRO', 'DEZEMBRO']
const MARCA = 'Importado do painel Alfabetiza Pará'

type L = Record<string, unknown>
const num = (v: unknown) => (v === null || v === undefined || v === '' || Number.isNaN(Number(v)) ? null : Number(v))
const pct = (parte: number, total: number) => (total ? Math.round((parte / total) * 10000) / 100 : null)
const r2 = (v: number) => Math.round(v * 100) / 100
const txt = (v: unknown) => String(v ?? '').trim()
const gestao = (nome: string) => /gestor|diretor|coordenador/i.test(nome)
const unicos = <T,>(linhas: T[], chave: (x: T) => string) => [...new Map(linhas.map((x) => [chave(x), x])).values()]
async function lotes<T>(linhas: T[], fazer: (parte: T[]) => PromiseLike<{ error: unknown }>) {
  for (let i = 0; i < linhas.length; i += 500) {
    const { error } = await fazer(linhas.slice(i, i + 500))
    if (error) throw error
  }
}

// ---------------------------------------------------------------------
// Panorama do estado
// ---------------------------------------------------------------------
async function panorama() {
  const prog = await abrir(RELATORIOS.programa)
  const adesao = await consultar(prog, 'ADESÃO AO ALFABETIZA PARÁ', {}, ['REGIÃO', 'DRE', 'IBGE', 'MUNICÍPIO', 'ADESÃO', 'MATRÍCULAS', 'ESCOLAS'])
  const selos = await consultar(prog, 'SELO CNCA', {}, ['IBGE', 'ANO', 'SELO'])
  const ica = await consultar(await abrir(RELATORIOS.ica), 'BASE MUN ALFA', { SG_UF: 'PA' },
    ['ANO', 'CO_MUNICIPIO', 'NO_TP_REDE', 'PC_ALUNO_ALFABETIZADO', 'META 24', 'META 25', 'META 26', 'META 27', 'META 28', 'META 29', 'META 30'])

  const linhas = adesao.map((a) => {
    const ibge = txt(a.IBGE)
    const doIca = ica.filter((r) => txt(r.CO_MUNICIPIO) === ibge && txt(r.NO_TP_REDE).toUpperCase() === 'MUNICIPAL')
    const ultimo = doIca.sort((x, y) => Number(x.ANO) - Number(y.ANO)).at(-1)
    const metas: Record<string, number> = {}
    for (let a2 = 24; a2 <= 30; a2++) {
      const v = num(ultimo?.[`META ${a2}`])
      if (v !== null) metas[`20${a2}`] = r2(v * 100)
    }
    return {
      codigo_ibge: ibge,
      nome: txt(a['MUNICÍPIO']),
      regiao: txt(a['REGIÃO']) || null,
      dre: txt(a.DRE) || null,
      adesao: txt(a['ADESÃO']) === 'true',
      matriculas: num(a['MATRÍCULAS']),
      escolas: num(a.ESCOLAS),
      ica: Object.fromEntries(doIca.filter((r) => num(r.PC_ALUNO_ALFABETIZADO) !== null).map((r) => [String(r.ANO), r2(num(r.PC_ALUNO_ALFABETIZADO)! * 100)])),
      metas,
      selo: Object.fromEntries(selos.filter((s) => txt(s.IBGE) === ibge && s.SELO).map((s) => [txt(s.ANO), txt(s.SELO).toLowerCase()])),
      atualizado_em: new Date().toISOString(),
    }
  })
  const { error } = await admin.from('panorama_pa').upsert(linhas)
  if (error) throw error
  return { municipios: linhas.length }
}

// ---------------------------------------------------------------------
// Município completo
// ---------------------------------------------------------------------
async function municipio(municipioId: string, ibge: string) {
  const prog = await abrir(RELATORIOS.programa)
  const ades = (await consultar(prog, 'ADESÃO AO ALFABETIZA PARÁ', {}, ['IBGE', 'MUNICÍPIO'])).find((a) => txt(a.IBGE) === ibge)
  if (!ades) throw new Error('Município não encontrado no painel do Alfabetiza Pará.')
  const NOME = txt(ades['MUNICÍPIO'])

  const escolas = new Map<string, { nome: string; seg: Set<string>; loc: string | null }>()
  const escola = (inep: unknown, nome: unknown, seg: string, loc: string | null = null) => {
    const e = escolas.get(txt(inep)) ?? { nome: txt(nome), seg: new Set<string>(), loc: null }
    e.seg.add(seg)
    e.loc ??= loc
    escolas.set(txt(inep), e)
  }
  type Res = { inep?: string; ano: number; sigla: string; edicao: string; comp: string; anoEsc: number; part: number | null; pctAval?: number | null; media: number | null; valor: number | null; dist: Record<string, number> | null }
  const resEsc: Res[] = []
  const resRede: Res[] = []
  const metas: { inep: string | null; ano: number; sigla: string; comp: string; anoEsc: number; ind: string; valor: number }[] = []

  // Sondagens (escrita e leitura, 1º e 2º ano)
  const NIV = {
    escrita: [['PRÉ-SILÁBICOS', 'SILÁBICOS', 'SILÁBICOS-ALFABÉTICOS', 'ALFABÉTICOS'], ['Pré-silábico', 'Silábico', 'Silábico-alfabético', 'Alfabético']],
    leitura: [['NÃO LEU', 'LEU PALAVRAS', 'LEU FRASES', 'LEU O TEXTO'], ['Não leu', 'Leu palavras', 'Leu frases', 'Leu o texto']],
  } as const
  for (const r of await consultar(prog, 'SONDAGENS', { 'MUNICÍPIO': NOME })) {
    if (txt(r.REDE).toLowerCase() !== 'municipal') continue
    const loc = txt(r['LOCALIZAÇÃO'])
    escola(r.INEP, r.ESCOLA, 'anos_iniciais', loc ? loc[0]!.toUpperCase() + loc.slice(1).toLowerCase() : null)
    const [mes, ano] = txt(r['MÊS DA SONDAGEM']).split('/')
    const edicao = `${ano}-${String(MESES.indexOf(txt(mes).toUpperCase()) + 1).padStart(2, '0')}`
    for (const a of [1, 2]) {
      for (const [comp, [cols, nomes]] of Object.entries(NIV)) {
        const cont = cols.map((c) => num(r[`${comp.toUpperCase()} ${a}º ANO - ${c}`]) ?? 0)
        const total = cont.reduce((x, y) => x + y, 0)
        if (!total) continue
        resEsc.push({ inep: txt(r.INEP), ano: Number(ano), sigla: 'SEA', edicao, comp, anoEsc: a, part: total, media: null, valor: pct(cont[3]!, total), dist: Object.fromEntries(nomes.map((n, i) => [n, cont[i]!])) })
      }
    }
  }

  // Fluência leitora (2º ano)
  const NF = ['Pré-leitor - Nível 1', 'Pré-leitor - Nível 2', 'Pré-leitor - Nível 3', 'Pré-leitor - Nível 4', 'Leitor iniciante', 'Leitor fluente']
  const NFN = ['Pré-leitor 1', 'Pré-leitor 2', 'Pré-leitor 3', 'Pré-leitor 4', 'Leitor iniciante', 'Leitor fluente']
  for (const r of await consultar(await abrir(RELATORIOS.fluencia), 'BASE_FLUENCIA', { CD_municipio: ibge })) {
    if (r.Rede !== 'Municipal' || !['ESCOLA', 'MUNICIPIO'].includes(txt(r.Tipo))) continue
    const cont = NF.map((c) => num(r[c]) ?? 0)
    const total = cont.reduce((x, y) => x + y, 0)
    if (!total) continue
    const base = { ano: Number(txt(r['Edição']).slice(0, 4)), sigla: 'FLUENCIA', edicao: txt(r['Edição']), comp: 'leitura', anoEsc: 2, part: total, media: null, valor: pct(cont[4]! + cont[5]!, total), dist: Object.fromEntries(NFN.map((n, i) => [n, cont[i]!])) }
    if (r.Tipo === 'ESCOLA') {
      escola(r.cd_escola, r.Escola, 'anos_iniciais')
      resEsc.push({ ...base, inep: txt(r.cd_escola) })
    } else {
      resRede.push({ ...base, pctAval: pct(num(r['Estudantes com participação efetiva']) ?? 0, num(r['Estudantes previstos']) ?? 0) })
    }
  }

  // SisPAE (CAEd)
  const DISC: Record<string, string> = { 'Língua Portuguesa - Leitura': 'lp_leitura', 'Língua Portuguesa - Escrita e Leitura': 'lp_escrita_leitura', 'Matemática': 'matematica' }
  const PAD = ['Abaixo do Básico', 'Básico', 'Adequado', 'Avançado']
  for (const r of await consultar(await abrir(RELATORIOS.sispae), 'base_sispae', { 'Código município': ibge })) {
    const disc = DISC[txt(r['Disciplina'])]
    const a = Number(txt(r['Etapa']).match(/^(\d)º/)?.[1])
    if (r.Rede !== 'Municipal' || !['ESCOLA', 'MUNICIPIO'].includes(txt(r.Tipo)) || !disc || !a) continue
    const base = {
      ano: Number(r['Edição']), sigla: 'SISPAE', edicao: txt(r['Edição']), comp: disc, anoEsc: a, part: num(r.Efetivo), media: num(r['Proficiência']),
      valor: r2((num(r['Adequado %']) ?? 0) + (num(r['Avançado %']) ?? 0)), dist: Object.fromEntries(PAD.map((p) => [p, num(r[p]) ?? 0])),
    }
    if (r.Tipo === 'ESCOLA') {
      escola(r['Código escola'], r.Escola, a <= 5 ? 'anos_iniciais' : 'anos_finais')
      resEsc.push({ ...base, inep: txt(r['Código escola']) })
    } else {
      resRede.push({ ...base, pctAval: num(r['Participação %']) })
    }
  }

  // IDEB e SAEB
  const ETAPA: Record<string, number> = { 'Anos Iniciais': 5, 'Anos Finais': 9 }
  const ideb = await abrir(RELATORIOS.ideb)
  for (const r of await consultar(ideb, 'ideb_esc', { CO_MUNICIPIO: ibge })) {
    const a = ETAPA[txt(r.ETAPA)]
    if (r.REDE !== 'Municipal' || !a) continue
    const ano = Number(r.ANO), inep = txt(r.CO_ESCOLA)
    escola(inep, r.ESCOLA, a === 5 ? 'anos_iniciais' : 'anos_finais')
    if (num(r.IDEB) !== null) resEsc.push({ inep, ano, sigla: 'IDEB', edicao: String(ano), comp: 'ideb', anoEsc: a, part: null, media: null, valor: num(r.IDEB), dist: null })
    if (num(r.META) !== null) metas.push({ inep, ano, sigla: 'IDEB', comp: 'ideb', anoEsc: a, ind: 'ideb', valor: num(r.META)! })
    for (const [comp, col] of [['lingua_portuguesa', 'LP_SAEB'], ['matematica', 'MT_SAEB']] as const) {
      if (num(r[col]) !== null) resEsc.push({ inep, ano, sigla: 'SAEB', edicao: String(ano), comp, anoEsc: a, part: null, media: num(r[col]), valor: null, dist: null })
    }
  }
  for (const r of await consultar(ideb, 'ideb_uf', { 'Cod Unid': ibge })) {
    const a = ETAPA[txt(r.etapa)]
    if (r.dep_adm !== 'Municipal' || !a || r['Tipo Unid'] !== 'Município') continue
    const ano = Number(r.ANO)
    if (num(r.IDEB) !== null) resRede.push({ ano, sigla: 'IDEB', edicao: String(ano), comp: 'ideb', anoEsc: a, part: null, media: null, valor: num(r.IDEB), dist: null })
    if (num(r.META) !== null) metas.push({ inep: null, ano, sigla: 'IDEB', comp: 'ideb', anoEsc: a, ind: 'ideb', valor: num(r.META)! })
    for (const [comp, col] of [['lingua_portuguesa', 'SAEB_LP'], ['matematica', 'SAEB_MT']] as const) {
      if (num(r[col]) !== null) resRede.push({ ano, sigla: 'SAEB', edicao: String(ano), comp, anoEsc: a, part: null, media: num(r[col]), valor: null, dist: null })
    }
  }

  // ICA oficial + metas até 2030; anos ainda não publicados pelo MEC vêm do painel do programa
  const ica = (await consultar(await abrir(RELATORIOS.ica), 'BASE MUN ALFA', { CO_MUNICIPIO: ibge }))
    .filter((r) => txt(r.NO_TP_REDE).toUpperCase() === 'MUNICIPAL').sort((x, y) => Number(x.ANO) - Number(y.ANO))
  for (const r of ica) {
    const v = num(r.PC_ALUNO_ALFABETIZADO)
    if (v !== null) resRede.push({ ano: Number(r.ANO), sigla: 'CNCA', edicao: String(r.ANO), comp: 'alfabetizacao', anoEsc: 2, part: num(r['Censo_2º']), pctAval: r2((num(r.PC_AVALIADOS_LP) ?? 0) * 100), media: null, valor: r2(v * 100), dist: null })
  }
  const ult = ica.at(-1)
  for (let a = 24; a <= 30; a++) {
    const v = num(ult?.[`META ${a}`])
    if (v !== null) metas.push({ inep: null, ano: 2000 + a, sigla: 'CNCA', comp: 'alfabetizacao', anoEsc: 2, ind: 'percentual_adequado', valor: r2(v * 100) })
  }
  const anosIca = new Set(ica.map((r) => Number(r.ANO)))
  for (const r of await consultar(prog, 'METAS', { 'MUNICÍPIO': NOME }, ['ANO', 'resultado'])) {
    const ano = Number(r.ANO), v = num(r.resultado)
    if (v && !anosIca.has(ano)) resRede.push({ ano, sigla: 'CNCA', edicao: String(ano), comp: 'alfabetizacao', anoEsc: 2, part: null, media: null, valor: v, dist: null })
  }

  // ---------- Gravação ----------
  const { data: avs } = await admin.from('avaliacoes').select('id, sigla')
  const av = new Map((avs ?? []).map((a) => [a.sigla, a.id]))

  // Escolas: não mexe em escola com o mesmo INEP de outro município
  const ineps = [...escolas.keys()]
  const { data: existentes } = await admin.from('escolas').select('codigo_inep, municipio_id, segmentos, localizacao').in('codigo_inep', ineps)
  const ex = new Map((existentes ?? []).map((e) => [e.codigo_inep, e]))
  const novas = [...escolas].filter(([i]) => !ex.has(i) || ex.get(i)!.municipio_id === municipioId).map(([i, e]) => ({
    municipio_id: municipioId, codigo_inep: i, nome: e.nome,
    segmentos: [...new Set([...(ex.get(i)?.segmentos ?? []), ...e.seg])] as ('infantil' | 'anos_iniciais' | 'anos_finais')[],
    localizacao: e.loc ?? ex.get(i)?.localizacao ?? null,
  }))
  await lotes(novas, (p) => admin.from('escolas').upsert(p, { onConflict: 'codigo_inep' }))
  const { data: ids } = await admin.from('escolas').select('id, codigo_inep').eq('municipio_id', municipioId)
  const idDe = new Map((ids ?? []).map((e) => [e.codigo_inep, e.id]))

  const linhasEsc = unicos(resEsc.filter((r) => idDe.has(r.inep!)), (r) => [r.inep, r.sigla, r.edicao, r.comp, r.anoEsc].join('|')).map((r) => ({
    municipio_id: municipioId, escola_id: idDe.get(r.inep!)!, ano_letivo: r.ano, avaliacao_id: av.get(r.sigla)!, edicao: r.edicao, componente: r.comp, ano_escolar: r.anoEsc,
    origem: 'importado', participantes: r.part, media_proficiencia: r.media, valor: r.valor, distribuicao_niveis: r.dist, atualizado_em: new Date().toISOString(),
  }))
  await lotes(linhasEsc, (p) => admin.from('resultados_escola').upsert(p, { onConflict: 'escola_id,avaliacao_id,edicao,componente,ano_escolar' }))

  const linhasRede = unicos(resRede, (r) => [r.sigla, r.edicao, r.comp, r.anoEsc].join('|')).map((r) => ({
    municipio_id: municipioId, ano_letivo: r.ano, avaliacao_id: av.get(r.sigla)!, edicao: r.edicao, componente: r.comp, ano_escolar: r.anoEsc,
    participantes: r.part, percentual_avaliados: r.pctAval ?? null, media_proficiencia: r.media, valor: r.valor, distribuicao_niveis: r.dist, atualizado_em: new Date().toISOString(),
  }))
  await lotes(linhasRede, (p) => admin.from('resultados_rede').upsert(p, { onConflict: 'municipio_id,avaliacao_id,edicao,componente,ano_escolar' }))

  const linhasMetas = unicos(metas.filter((m) => m.inep === null || idDe.has(m.inep)), (m) => [m.inep, m.ano, m.sigla, m.comp, m.anoEsc, m.ind].join('|')).map((m) => ({
    municipio_id: municipioId, escola_id: m.inep ? idDe.get(m.inep)! : null, ano_letivo: m.ano, avaliacao_id: av.get(m.sigla)!, componente: m.comp, ano_escolar: m.anoEsc, indicador: m.ind, valor_meta: m.valor,
  }))
  await lotes(linhasMetas, (p) => admin.from('metas').upsert(p, { onConflict: 'municipio_id,escola_id,ano_letivo,avaliacao_id,componente,ano_escolar,indicador' }))

  // Formações realizadas (agenda): troca as importadas antes pelas atuais
  const formacoes = (await consultar(prog, 'FORMAÇÃO - MUNICÍPIOS', { 'MUNICÍPIO': NOME })).filter((r) => r.DATA).map((r) => {
    const [d, m, a] = txt(r.DATA).split('/')
    const modalidade = txt(r.MODALIDADE).toLowerCase()
    return {
      municipio_id: municipioId, segmento: gestao(txt(r['FORMAÇÃO'])) ? null : 'anos_iniciais' as const, tipo: 'formacao',
      titulo: `${txt(r['FORMAÇÃO'])} · Módulo ${r['MÓDULO']}${r.ENCONTRO ? ` · Encontro ${r.ENCONTRO}` : ''}`,
      inicio: `${a}-${m}-${d}T08:00:00-03:00`, local: modalidade ? modalidade[0]!.toUpperCase() + modalidade.slice(1) : null,
      publico: txt(r['FORMAÇÃO']), previstos: num(r.PREVISTOS), presentes: num(r.PRESENTES), descricao: MARCA,
    }
  })
  await admin.from('agenda').delete().eq('municipio_id', municipioId).eq('descricao', MARCA)
  if (formacoes.length) {
    const { error } = await admin.from('agenda').insert(formacoes)
    if (error) throw error
  }

  // Avaliação das formações, consolidada por módulo
  const CRIT = ['DIDÁTICA', 'INTERAÇÃO', 'METODOLOGIA', 'RESPEITO', 'TEMPO', 'MATERIAL', 'ESPAÇO', 'ALIMENTAÇÃO', 'COMPREENSÃO', 'CONTEÚDO', 'SEGURANÇA']
  const grupos = new Map<string, L[]>()
  for (const r of await consultar(prog, 'AV FORMAÇÕES', { 'MUNICÍPIO': NOME })) {
    const k = [r.ANO, txt(r['FORMAÇÃO']), txt(r['MÓDULO'])].join('|')
    grupos.set(k, [...(grupos.get(k) ?? []), r])
  }
  const avals = [...grupos].map(([k, rs]) => {
    const [ano, formacao, modulo] = k.split('|') as [string, string, string]
    const notas: Record<string, number> = {}
    for (const c of CRIT) {
      const v = rs.map((r) => num(r[c])).filter((x): x is number => x !== null)
      if (v.length) notas[c[0] + c.slice(1).toLowerCase()] = r2(v.reduce((a, b) => a + b, 0) / v.length)
    }
    const comentarios = [...new Set(rs.map((r) => txt(r['COMENTÁRIOS'])).filter((c) => c && !['-', '.'].includes(c)))].slice(0, 40)
    return { municipio_id: municipioId, segmento: gestao(formacao) ? null : 'anos_iniciais' as const, ano: Number(ano), formacao, modulo, respostas: rs.length, notas, comentarios, atualizado_em: new Date().toISOString() }
  })
  await lotes(avals, (p) => admin.from('avaliacoes_formacao').upsert(p, { onConflict: 'municipio_id,ano,formacao,modulo' }))

  // Selo CNCA
  const selos = (await consultar(prog, 'SELO CNCA', { IBGE: ibge }, ['ANO', 'SELO'])).filter((s) => s.SELO).map((s) => {
    const n = txt(s.SELO).toLowerCase()
    return { municipio_id: municipioId, ano: Number(s.ANO), nivel: ['ouro', 'prata', 'bronze'].includes(n) ? n : 'nenhum' }
  })
  await lotes(selos, (p) => admin.from('selo_cnca').upsert(p, { onConflict: 'municipio_id,ano' }))

  return { escolas: novas.length, resultados_escola: linhasEsc.length, resultados_rede: linhasRede.length, metas: linhasMetas.length, formacoes: formacoes.length, avaliacoes_formacao: avals.length, selos: selos.length }
}

// ---------------------------------------------------------------------
Deno.serve(async (req) => {
  const origem = req.headers.get('origin') ?? ''
  const cors = {
    'Access-Control-Allow-Origin': ORIGENS.includes(origem) ? origem : ORIGENS[0]!,
    'Access-Control-Allow-Headers': 'authorization, content-type, apikey, x-client-info',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    Vary: 'Origin',
  }
  const resposta = (corpo: unknown, status = 200) => new Response(JSON.stringify(corpo), { status, headers: { ...cors, 'Content-Type': 'application/json' } })
  if (req.method === 'OPTIONS') return new Response(null, { headers: cors })
  if (req.method !== 'POST') return resposta({ erro: 'Método não permitido.' }, 405)
  if (!ORIGENS.includes(origem)) return resposta({ erro: 'Origem não autorizada.' }, 403)

  const token = req.headers.get('authorization')?.replace(/^Bearer /i, '') ?? ''
  const { data: auth } = await admin.auth.getUser(token)
  if (!auth.user) return resposta({ erro: 'Sessão inválida. Entre de novo.' }, 401)
  const { data: eu } = await admin.from('membros').select('papel').eq('user_id', auth.user.id).maybeSingle()
  if (eu?.papel !== 'dono') return resposta({ erro: 'Só o dono da plataforma pode importar.' }, 403)

  const corpo = await req.json().catch(() => ({}))
  let municipioId: string | null = null
  if (corpo.acao === 'municipio') {
    const ibge = String(corpo.codigo_ibge ?? '')
    if (!/^\d{7}$/.test(ibge)) return resposta({ erro: 'Código IBGE inválido.' }, 400)
    const { data: m } = await admin.from('municipios').select('id').eq('codigo_ibge', ibge).maybeSingle()
    municipioId = m?.id ?? null
    if (!municipioId) {
      // Cadastra o município a partir do panorama (vira cliente em implantação)
      const { data: p } = await admin.from('panorama_pa').select('nome').eq('codigo_ibge', ibge).maybeSingle()
      if (!p) return resposta({ erro: 'Atualize o panorama do Pará antes de importar este município.' }, 400)
      const { data: novo, error } = await admin.from('municipios').insert({ codigo_ibge: ibge, nome: p.nome, uf: 'PA' }).select('id').single()
      if (error) return resposta({ erro: 'Não foi possível cadastrar o município.' }, 500)
      municipioId = novo.id
    }
  } else if (corpo.acao !== 'panorama') {
    return resposta({ erro: 'Ação desconhecida.' }, 400)
  }

  const { data: log } = await admin.from('importacoes').insert({ municipio_id: municipioId, iniciado_por: auth.user.id }).select('id').single()
  try {
    const resumo = municipioId ? await municipio(municipioId, String(corpo.codigo_ibge)) : await panorama()
    await admin.from('importacoes').update({ status: 'concluida', concluido_em: new Date().toISOString(), resumo }).eq('id', log!.id)
    return resposta({ ok: true, municipio_id: municipioId, resumo })
  } catch (e) {
    const msg = e instanceof Error ? e.message : (e as { message?: string })?.message ?? 'Falha na importação.'
    await admin.from('importacoes').update({ status: 'erro', concluido_em: new Date().toISOString(), erro: msg }).eq('id', log!.id)
    // O detalhe técnico fica registrado em importacoes.erro; a tela recebe só um aviso
    return resposta({ erro: 'A importação falhou. Veja o detalhe em Atividade e importações.' }, 502)
  }
})
