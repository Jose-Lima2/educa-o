import { ArrowDown, ArrowUp, Download, Search, TrendingDown, TrendingUp, Trophy } from 'lucide-react'
import { useState } from 'react'
import { CabecalhoPagina } from '@/components/carta/cabecalho'
import { Seletor } from '@/components/carta/campo'
import { fmt, fmtInt } from '@/components/carta/escala'
import { MunicipioFicha } from '@/components/carta/municipio-ficha'
import { Painel, Vazio } from '@/components/carta/painel'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Skeleton } from '@/components/ui/skeleton'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { COR_SELO, faixaIca, NOME_SELO, SITUACAO, usePara, type MunicipioPa } from '@/lib/dono'
import { ETAPA, useFunil } from '@/lib/funil'
import { cn } from '@/lib/utils'
import { PanoramaVazio } from './dono'

const normalizar = (s: string) => s.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase()
type Coluna = 'nome' | 'ica' | 'dif' | 'evolucao' | 'matriculas'
const VALOR: Record<Coluna, (m: MunicipioPa) => number | string> = {
  nome: (m) => normalizar(m.nome),
  ica: (m) => m.icaAtual ?? -1,
  dif: (m) => (m.icaAtual !== undefined && m.metaAtual !== undefined ? m.icaAtual - m.metaAtual : -999),
  evolucao: (m) => (m.icaAtual !== undefined && m.icaInicial !== undefined ? m.icaAtual - m.icaInicial : -999),
  matriculas: (m) => m.matriculas ?? -1,
}

type Ordem = { col: Coluna; desc: boolean }
function Cab({ col, ordem, onOrdenar, children, direita, className }: { col: Coluna; ordem: Ordem; onOrdenar: (o: Ordem) => void; children: string; direita?: boolean; className?: string }) {
  const ativa = ordem.col === col
  return (
    <th className={cn('py-2 pr-3 font-medium', direita && 'text-right', className)} aria-sort={ativa ? (ordem.desc ? 'descending' : 'ascending') : 'none'}>
      <button type="button" onClick={() => onOrdenar({ col, desc: ativa ? !ordem.desc : col !== 'nome' })} className={cn('inline-flex items-center gap-1 hover:text-foreground', ativa && 'text-foreground')}>
        {children}{ativa && (ordem.desc ? <ArrowDown className="size-3" /> : <ArrowUp className="size-3" />)}
      </button>
    </th>
  )
}

export default function RankingMunicipios() {
  const { carregando, municipios } = usePara()
  const etapas = new Map((useFunil().data ?? []).map((p) => [p.codigo_ibge, p.etapa]))
  const [grupo, setGrupo] = useState<'todos' | 'clientes' | 'funil' | 'outros'>('todos')
  const [dre, setDre] = useState('')
  const [busca, setBusca] = useState('')
  const [ordem, setOrdem] = useState<Ordem>({ col: 'ica', desc: true })
  const [sel, setSel] = useState<string | null>(null)

  const dres = [...new Set(municipios.map((m) => m.dre).filter(Boolean))].sort() as string[]
  const lista = municipios
    .filter((m) => (grupo === 'todos' || (grupo === 'clientes' ? !!m.cliente : grupo === 'funil' ? !m.cliente && etapas.has(m.codigo_ibge) : !m.cliente)) && (!dre || m.dre === dre) && normalizar(m.nome).includes(normalizar(busca)))
    .sort((a, b) => {
      const va = VALOR[ordem.col](a), vb = VALOR[ordem.col](b)
      const c = va < vb ? -1 : va > vb ? 1 : 0
      return ordem.desc ? -c : c
    })
  const posicao = new Map([...municipios].sort((a, b) => (b.icaAtual ?? -1) - (a.icaAtual ?? -1)).map((m, i) => [m.codigo_ibge, i + 1]))

  return (
    <>
      <CabecalhoPagina
        titulo="Ranking dos municípios"
        descricao="Todos os municípios do Pará pelo Indicador Criança Alfabetizada: resultado, meta do ano, evolução desde 2023 e selo."
        filtros={
          <>
            <label className="relative block w-full sm:w-56">
              <Search className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="Buscar município" className="bg-card pl-8" aria-label="Buscar município" />
            </label>
            <Seletor aria-label="DRE" value={dre} onChange={(e) => setDre(e.target.value)} className="w-full bg-card sm:w-52">
              <option value="">Todas as DREs</option>
              {dres.map((d) => <option key={d} value={d}>{d}</option>)}
            </Seletor>
            <Tabs value={grupo} onValueChange={(v) => setGrupo(v as typeof grupo)} className="min-w-0 max-w-full">
              <TabsList>
                <TabsTrigger value="todos">Todos</TabsTrigger>
                <TabsTrigger value="clientes">Clientes</TabsTrigger>
                <TabsTrigger value="funil">No funil</TabsTrigger>
                <TabsTrigger value="outros">Não clientes</TabsTrigger>
              </TabsList>
            </Tabs>
            <Button variant="outline" className="h-10" onClick={() => exportarCsv(lista, posicao)}><Download /> CSV</Button>
          </>
        }
      />
      {carregando ? <Skeleton className="h-[36rem]" /> : !municipios.length ? <PanoramaVazio /> : (
        <>
        <Destaques municipios={municipios} onAbrir={setSel} />
        <Painel className="mt-5" titulo={`${lista.length} municípios`} descricao="Posição no estado pelo ICA mais recente. Clique para abrir a ficha.">
          {lista.length ? (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b text-left text-xs text-muted-foreground">
                    <th className="w-10 py-2 pr-3 font-medium">#</th>
                    <Cab ordem={ordem} onOrdenar={setOrdem} col="nome">Município</Cab>
                    <Cab ordem={ordem} onOrdenar={setOrdem} col="ica" direita>ICA</Cab>
                    <th className="hidden py-2 pr-3 text-right font-medium sm:table-cell">Meta</th>
                    <Cab ordem={ordem} onOrdenar={setOrdem} col="dif" className="hidden lg:table-cell">Até a meta</Cab>
                    <Cab ordem={ordem} onOrdenar={setOrdem} col="evolucao" direita className="hidden lg:table-cell">Evolução desde 2023</Cab>
                    <th className="hidden py-2 pr-3 font-medium xl:table-cell">Selo</th>
                    <Cab ordem={ordem} onOrdenar={setOrdem} col="matriculas" direita className="hidden sm:table-cell">Matrículas</Cab>
                  </tr>
                </thead>
                <tbody>
                  {lista.map((m) => {
                    const f = faixaIca(m)
                    const dif = m.icaAtual !== undefined && m.metaAtual !== undefined ? m.icaAtual - m.metaAtual : undefined
                    const evo = m.icaAtual !== undefined && m.icaInicial !== undefined ? m.icaAtual - m.icaInicial : undefined
                    return (
                      <tr key={m.codigo_ibge} className={cn('border-b border-border/60 transition-colors last:border-0 hover:bg-accent/50', m.cliente && 'bg-[color-mix(in_srgb,var(--h-5)_6%,transparent)]')}>
                        <td className="py-2.5 pr-3 text-muted-foreground tabular-nums">{posicao.get(m.codigo_ibge)}</td>
                        <td className="py-2.5 pr-3">
                          <button type="button" onClick={() => setSel(m.codigo_ibge)} className="text-left font-medium underline-offset-4 hover:underline">{m.nome}</button>
                          <span className="block text-xs text-muted-foreground">
                            {m.dre ?? '—'}
                            {m.cliente ? <> · <span className="font-semibold text-[#30a46c]">cliente · {SITUACAO[m.cliente.situacao].nome.toLowerCase()}</span></>
                              : etapas.get(m.codigo_ibge) && <> · <span className="font-semibold" style={{ color: ETAPA[etapas.get(m.codigo_ibge)!].cor }}>funil · {ETAPA[etapas.get(m.codigo_ibge)!].nome.toLowerCase()}</span></>}
                          </span>
                        </td>
                        <td className="py-2.5 pr-3 text-right font-semibold tabular-nums">{m.icaAtual !== undefined ? `${fmt(m.icaAtual)}%` : '—'}</td>
                        <td className="hidden py-2.5 pr-3 text-right tabular-nums text-muted-foreground sm:table-cell">{m.metaAtual !== undefined ? `${fmt(m.metaAtual)}%` : '—'}</td>
                        <td className="hidden w-[18%] py-2.5 pr-3 lg:table-cell">
                          {dif !== undefined && f ? (
                            <div className="flex items-center gap-2">
                              <div className="relative h-2 flex-1 rounded-full bg-muted">
                                <div className="absolute inset-y-0 left-0 rounded-full" style={{ width: `${Math.min(100, (m.icaAtual! / Math.max(m.metaAtual!, 1)) * 100)}%`, background: f.cor }} />
                              </div>
                              <span className="w-12 text-right text-xs tabular-nums" style={{ color: dif < 0 ? 'oklch(0.5 0.15 40)' : 'oklch(0.45 0.1 172)' }}>{dif > 0 ? '+' : ''}{fmt(dif)}</span>
                            </div>
                          ) : <span className="text-xs text-muted-foreground">—</span>}
                        </td>
                        <td className="hidden py-2.5 pr-3 lg:table-cell">
                          {evo !== undefined ? (
                            <span className="flex items-center justify-end gap-2">
                              <Linha serie={m.ica} />
                              <span className={cn('w-16 text-right text-xs font-semibold tabular-nums', evo >= 0 ? 'text-[#248a57]' : 'text-[color-mix(in_srgb,var(--h-2),black_30%)]')}>{evo > 0 ? '+' : ''}{fmt(evo)} p.p.</span>
                            </span>
                          ) : <span className="block text-right text-xs text-muted-foreground">—</span>}
                        </td>
                        <td className="hidden py-2.5 pr-3 xl:table-cell">
                          {m.seloAtual ? <span className="inline-flex items-center gap-1.5 text-xs"><span className="size-2.5 rounded-full" style={{ background: COR_SELO[m.seloAtual] }} />{NOME_SELO[m.seloAtual] ?? m.seloAtual}</span> : <span className="text-xs text-muted-foreground">—</span>}
                        </td>
                        <td className="hidden py-2.5 text-right tabular-nums sm:table-cell">{m.matriculas != null ? fmtInt(m.matriculas) : '—'}</td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          ) : <Vazio titulo="Nenhum município encontrado">Ajuste a busca ou os filtros.</Vazio>}
        </Painel>
        </>
      )}
      <MunicipioFicha municipio={municipios.find((m) => m.codigo_ibge === sel) ?? null} onFechar={() => setSel(null)} />
    </>
  )
}

// Mini gráfico da série do ICA (2023 → hoje)
function Linha({ serie }: { serie: Record<string, number> }) {
  const pts = Object.entries(serie).sort(([a], [b]) => Number(a) - Number(b)).map(([, v]) => v)
  if (pts.length < 2) return null
  const min = Math.min(...pts), max = Math.max(...pts), amp = Math.max(max - min, 1)
  const d = pts.map((v, i) => `${(i / (pts.length - 1)) * 56 + 2},${20 - ((v - min) / amp) * 16}`).join(' ')
  const sobe = pts.at(-1)! >= pts[0]!
  return (
    <svg viewBox="0 0 60 24" className="h-6 w-15 shrink-0" aria-hidden>
      <polyline points={d} fill="none" stroke={sobe ? '#30a46c' : 'var(--h-2)'} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

// Três recortes rápidos: melhores do estado, quem mais avançou e quem está mais longe da meta
function Destaques({ municipios, onAbrir }: { municipios: MunicipioPa[]; onAbrir: (ibge: string) => void }) {
  const com = municipios.filter((m) => m.icaAtual !== undefined)
  const topo = [...com].sort((a, b) => b.icaAtual! - a.icaAtual!).slice(0, 3)
  const avanco = com.filter((m) => m.icaInicial !== undefined).sort((a, b) => (b.icaAtual! - b.icaInicial!) - (a.icaAtual! - a.icaInicial!)).slice(0, 3)
  const longe = com.filter((m) => m.metaAtual !== undefined).sort((a, b) => (a.icaAtual! - a.metaAtual!) - (b.icaAtual! - b.metaAtual!)).slice(0, 3)
  const blocos = [
    { titulo: 'Melhores do Pará', icone: Trophy, cor: 'text-primary bg-[#e8f2fd]', itens: topo.map((m) => ({ m, valor: `${fmt(m.icaAtual!)}%` })) },
    { titulo: 'Mais avançaram desde 2023', icone: TrendingUp, cor: 'text-[#248a57] bg-[#e3f5ea]', itens: avanco.map((m) => ({ m, valor: `+${fmt(m.icaAtual! - m.icaInicial!)} p.p.` })) },
    { titulo: 'Mais longe da meta', icone: TrendingDown, cor: 'text-[color-mix(in_srgb,var(--h-2),black_30%)] bg-[color-mix(in_srgb,var(--h-2)_14%,white)]', itens: longe.map((m) => ({ m, valor: `${fmt(m.icaAtual! - m.metaAtual!)} p.p.` })) },
  ]
  return (
    <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
      {blocos.map((b) => (
        <section key={b.titulo} className="cartao min-w-0 p-5">
          <h2 className="flex items-center gap-2.5 text-sm font-bold"><span className={cn('grid size-8 place-items-center rounded-full', b.cor)}><b.icone className="size-4" /></span>{b.titulo}</h2>
          <ol className="mt-3 grid gap-1">
            {b.itens.map(({ m, valor }, i) => (
              <li key={m.codigo_ibge}>
                <button type="button" onClick={() => onAbrir(m.codigo_ibge)} className="flex w-full items-center gap-3 rounded-xl px-2 py-1.5 text-left text-sm transition-colors hover:bg-muted">
                  <span className="w-4 text-xs font-semibold text-muted-foreground tabular-nums">{i + 1}</span>
                  <span className="min-w-0 flex-1 truncate font-medium">{m.nome}</span>
                  <span className="font-semibold tabular-nums">{valor}</span>
                </button>
              </li>
            ))}
          </ol>
        </section>
      ))}
    </div>
  )
}

// Planilha com o que está na tela (abre no Excel com acentos)
function exportarCsv(lista: MunicipioPa[], posicao: Map<string, number>) {
  const linhas = [['Posição', 'Município', 'DRE', 'ICA', 'Meta', 'Diferença', 'ICA 2023', 'Selo', 'Matrículas', 'Cliente']]
  for (const m of lista) {
    const n = (v?: number) => (v === undefined ? '' : String(v).replace('.', ','))
    linhas.push([String(posicao.get(m.codigo_ibge) ?? ''), m.nome, m.dre ?? '', n(m.icaAtual), n(m.metaAtual),
      n(m.icaAtual !== undefined && m.metaAtual !== undefined ? +(m.icaAtual - m.metaAtual).toFixed(1) : undefined), n(m.icaInicial),
      m.seloAtual ? NOME_SELO[m.seloAtual] ?? m.seloAtual : '', m.matriculas != null ? String(m.matriculas) : '', m.cliente ? 'sim' : 'não'])
  }
  const csv = '\ufeff' + linhas.map((l) => l.map((c) => `"${c.replace(/"/g, '""')}"`).join(';')).join('\r\n')
  const a = document.createElement('a')
  a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }))
  a.download = 'ranking-ica-para.csv'
  a.click()
  URL.revokeObjectURL(a.href)
}
