// Leitor dos relatórios Power BI publicados na web (somente leitura, dados públicos).
const HOST = 'https://wabi-brazil-south-b-primary-api.analysis.windows.net/public/reports'

export type Relatorio = { chave: string; modelo: number; medidas: Set<string>; colunas: Map<string, string[]> }
type Linha = Record<string, unknown>

async function pedir(chave: string, url: string, corpo?: unknown) {
  const r = await fetch(url, {
    method: corpo ? 'POST' : 'GET',
    headers: { 'X-PowerBI-ResourceKey': chave, 'Content-Type': 'application/json' },
    body: corpo ? JSON.stringify(corpo) : undefined,
  })
  if (!r.ok) throw new Error(`Power BI respondeu ${r.status}`)
  return r.json()
}

// Descobre o modelo do relatório e as colunas de cada tabela
export async function abrir(chave: string): Promise<Relatorio> {
  const me = await pedir(chave, `${HOST}/${chave}/modelsAndExploration?preferReadOnlySession=true`)
  const modelo = me.models[0].id as number
  const cs = await pedir(chave, `${HOST}/conceptualschema`, { modelIds: [modelo], userPreferredLocale: 'pt-BR' })
  const colunas = new Map<string, string[]>()
  const medidas = new Set<string>()
  for (const e of cs.schemas[0].schema.Entities) {
    colunas.set(e.Name, e.Properties.filter((p: Linha) => 'Column' in p).map((p: Linha) => p.Name))
    for (const p of e.Properties) if ('Measure' in p) medidas.add(`${e.Name}.${p.Name}`)
  }
  return { chave, modelo, medidas, colunas }
}

// Consulta uma tabela inteira (todas as colunas, ou as pedidas), com filtro "coluna = valor(es)"
export async function consultar(rel: Relatorio, ent: string, onde: Record<string, string | string[]> = {}, cols?: string[]): Promise<Linha[]> {
  const nomes = cols ?? rel.colunas.get(ent) ?? []
  if (!nomes.length) throw new Error(`Tabela ${ent} não encontrada no relatório`)
  const ref = { Expression: { SourceRef: { Source: 't' } } }
  const select = nomes.map((c) => ({ [rel.medidas.has(`${ent}.${c}`) ? 'Measure' : 'Column']: { ...ref, Property: c }, Name: `t.${c}` }))
  const where = Object.entries(onde).map(([c, v]) => ({
    Condition: { In: { Expressions: [{ Column: { ...ref, Property: c } }], Values: [v].flat().map((x) => [{ Literal: { Value: `'${x.replaceAll("'", "''")}'` } }]) } },
  }))
  const corpo = {
    version: '1.0.0',
    queries: [{ Query: { Commands: [{ SemanticQueryDataShapeCommand: {
      Query: { Version: 2, From: [{ Name: 't', Entity: ent, Type: 0 }], Select: select, ...(where.length ? { Where: where } : {}) },
      Binding: { Primary: { Groupings: [{ Projections: nomes.map((_, i) => i) }] }, DataReduction: { DataVolume: 4, Primary: { Window: { Count: 30000 } } }, Version: 1 },
    } }] } }],
    cancelQueries: [],
    modelId: rel.modelo,
  }
  const res = (await pedir(rel.chave, `${HOST}/querydata?synchronous=true`, corpo)).results[0].result
  const ds = res.data?.dsr?.DS?.[0]
  if (!ds) throw new Error(`Consulta a ${ent} falhou`)
  // Decodifica o formato compacto (DSR): repetição (R), nulos (Ø) e dicionários de valores
  const dic = ds.ValueDicts ?? {}
  const linhas: Linha[] = []
  let ant: unknown[] = []
  let esquema: { DN?: string }[] = []
  for (const row of ds.PH[0].DM0 ?? []) {
    if (row.S) esquema = row.S
    const rep = row.R ?? 0, nul = row['Ø'] ?? 0
    const fila = [...(row.C ?? [])]
    const vals = esquema.map((s, i) => {
      if (rep >> i & 1) return ant[i]
      if (nul >> i & 1) return null
      const v = fila.shift()
      return s.DN && typeof v === 'number' ? dic[s.DN][v] : v
    })
    ant = vals
    linhas.push(Object.fromEntries(nomes.map((n, i) => [n, vals[i]])))
  }
  return linhas
}
