import { useState } from 'react'
import { Bar, BarChart, CartesianGrid, XAxis, YAxis } from 'recharts'
import { TabelaEscolas, type LinhaEscola } from '@/components/carta/acompanhamento'
import { BarraNiveis } from '@/components/carta/barra-niveis'
import { CabecalhoPagina } from '@/components/carta/cabecalho'
import { Seletor } from '@/components/carta/campo'
import { EscolaDetalhe } from '@/components/carta/escola-detalhe'
import { fmt } from '@/components/carta/escala'
import { MapaDaRede } from '@/components/carta/mapa-da-rede'
import { Painel, Vazio } from '@/components/carta/painel'
import { RankingEscolas } from '@/components/carta/ranking'
import { ChartContainer, ChartTooltip, ChartTooltipContent, type ChartConfig } from '@/components/ui/chart'
import { Skeleton } from '@/components/ui/skeleton'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { COMPONENTES, edicoes, NIVEIS, useMetasRede, useResultadosEscola, useResultadosRede, vetor, type Escola, type Ponto } from '@/lib/dados'

const config = { lp: { label: 'Língua Portuguesa', color: 'var(--chart-1)' }, mt: { label: 'Matemática', color: 'var(--chart-2)' } } satisfies ChartConfig
type Aba = 'IDEB' | 'SAEB' | 'SISPAE'
const ETAPAS = { 5: 'Anos iniciais (5º ano)', 9: 'Anos finais (9º ano)' }

export default function Avaliacoes({ etapa = 5 }: { etapa?: 5 | 9 }) {
  // Anos finais abrem direto no IDEB do 9º ano
  const [aba, setAba] = useState<Aba>(etapa === 9 ? 'IDEB' : 'SISPAE')
  return (
    <>
      <CabecalhoPagina
        titulo="Avaliações externas"
        descricao="SisPAE (CAEd), IDEB e SAEB por edição, com o resultado oficial do município e o de cada escola."
        filtros={
          <Tabs value={aba} onValueChange={(v) => setAba(v as Aba)}>
            <TabsList>
              <TabsTrigger value="SISPAE">SisPAE</TabsTrigger>
              <TabsTrigger value="IDEB">IDEB</TabsTrigger>
              <TabsTrigger value="SAEB">SAEB</TabsTrigger>
            </TabsList>
          </Tabs>
        }
      />
      {aba === 'IDEB' ? <Ideb inicial={etapa} /> : aba === 'SAEB' ? <Saeb inicial={etapa} /> : <Sispae />}
    </>
  )
}

// Faixa de números da última edição, com a variação em relação à anterior
function Resumo({ itens }: { itens: { rotulo: string; valor: string; variacao?: number; unidade?: string; nota?: string }[] }) {
  return (
    <dl className="cartao mb-5 grid grid-cols-2 overflow-hidden lg:grid-cols-4 [&>div]:px-5 [&>div]:py-4 sm:[&>div]:px-6 [&>div:nth-child(odd)]:border-r [&>div:nth-child(-n+2)]:border-b lg:[&>div]:border-b-0 lg:[&>div:not(:last-child)]:border-r">
      {itens.map((i) => (
        <div key={i.rotulo}>
          <dt className="text-[0.6875rem] font-bold tracking-[0.12em] text-muted-foreground uppercase">{i.rotulo}</dt>
          <dd className="mt-1.5 text-2xl font-bold tracking-[-0.02em] tabular-nums">{i.valor}</dd>
          {i.variacao !== undefined ? (
            <p className={`mt-1 text-xs font-semibold tabular-nums ${i.variacao >= 0 ? 'text-[#248a57]' : 'text-[color-mix(in_srgb,var(--h-2),black_25%)]'}`}>
              {i.variacao >= 0 ? '▲' : '▼'} {i.variacao > 0 ? '+' : ''}{fmt(i.variacao)}{i.unidade ?? ''} vs. edição anterior
            </p>
          ) : i.nota ? <p className="mt-1 text-xs text-muted-foreground">{i.nota}</p> : null}
        </div>
      ))}
    </dl>
  )
}

function SeletorEtapa({ valor, onMudar }: { valor: number; onMudar: (v: number) => void }) {
  return (
    <Seletor aria-label="Etapa" value={valor} onChange={(e) => onMudar(+e.target.value)} className="mb-5 w-full sm:w-60">
      {Object.entries(ETAPAS).map(([v, n]) => <option key={v} value={v}>{n}</option>)}
    </Seletor>
  )
}

// Escolas da última edição, com detalhe ao clicar
// Linhas da tabela: valor da edição, variação contra a anterior
type Res = { edicao: string; valor: number | null; media_proficiencia: number | null; participantes: number | null; escola: Escola }
function linhasTabela(dados: Res[], edicao?: string, anterior?: string, campo: 'valor' | 'media_proficiencia' = 'valor'): LinhaEscola[] {
  const num = (x: Res) => x[campo] === null ? undefined : Number(x[campo])
  const antes = new Map(dados.filter((x) => x.edicao === anterior).map((x) => [x.escola.id, num(x)]))
  return dados.filter((x) => x.edicao === edicao).map((x) => ({ escola: x.escola, estudantes: x.participantes ?? 0, colunas: [num(x)], antes: antes.get(x.escola.id) }))
}

function BlocoEscolas({ titulo, descricao, pontos, referencia, unidade, escala, tabela }: {
  titulo: string; descricao: string; pontos: Ponto[]; referencia: number; unidade: string; escala?: number
  tabela: { linhas: LinhaEscola[]; coluna: string; anterior?: string; arquivo: string }
}) {
  const [sel, setSel] = useState<Escola | null>(null)
  const abaixo = pontos.filter((p) => p.valor < referencia).length
  return (
    <>
      <Painel className="lg:col-span-2" titulo={titulo} descricao={descricao}>
        {pontos.length ? (
          <div className="grid grid-cols-1 gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)]">
            <MapaDaRede pontos={pontos} meta={referencia} unidade={unidade} escala={escala} onSelecionar={setSel} />
            <RankingEscolas pontos={pontos} meta={referencia} rotuloMeta="Até a rede" unidade={unidade} escala={escala} limite={10} onSelecionar={setSel} />
          </div>
        ) : <Vazio titulo="Sem resultado por escola">Não há resultado por escola nesta edição.</Vazio>}
      </Painel>
      {tabela.linhas.length > 0 && (
        <Painel className="lg:col-span-2" titulo="Todas as escolas" descricao={`${abaixo} de ${pontos.length} escolas abaixo da rede. Clique numa escola para ver os detalhes.`}>
          <TabelaEscolas linhas={tabela.linhas} colunas={[tabela.coluna]} unidade={unidade} rotuloVariacao={tabela.anterior ? `vs. ${tabela.anterior}` : 'Variação'} arquivo={tabela.arquivo} onSelecionar={setSel} />
        </Painel>
      )}
      <EscolaDetalhe escola={sel} onFechar={() => setSel(null)} />
    </>
  )
}

function Ideb({ inicial }: { inicial: number }) {
  const [etapa, setEtapa] = useState(inicial)
  const rede = useResultadosRede('IDEB')
  const metas = useMetasRede('IDEB')
  const esc = useResultadosEscola('IDEB', { ano: etapa })
  if (rede.isLoading) return <Skeleton className="h-96" />
  const linhas = (rede.data ?? []).filter((r) => r.ano_escolar === etapa)
  const meta = (ano: number) => metas.data?.find((m) => m.ano_letivo === ano && m.ano_escolar === etapa)?.valor_meta
  const ultima = linhas.at(-1)
  const anterior = linhas.at(-2)
  const pontos = (esc.data ?? []).filter((x) => x.edicao === ultima?.edicao && x.valor !== null).map((x) => ({ ...x.escola, valor: Number(x.valor) }))
  const metaUlt = ultima ? meta(ultima.ano_letivo) : undefined
  return (
    <>
      <SeletorEtapa valor={etapa} onMudar={setEtapa} />
      {ultima && <Resumo itens={[
        { rotulo: `IDEB ${ultima.edicao}`, valor: fmt(Number(ultima.valor)), variacao: anterior ? Number(ultima.valor) - Number(anterior.valor) : undefined },
        { rotulo: 'Meta da edição', valor: metaUlt != null ? fmt(Number(metaUlt)) : '—', nota: metaUlt != null ? (Number(ultima.valor) >= Number(metaUlt) ? 'Meta alcançada' : 'Abaixo da meta') : undefined },
        { rotulo: 'Escolas avaliadas', valor: String(pontos.length) },
        { rotulo: 'Acima da rede', valor: String(pontos.filter((p) => p.valor >= Number(ultima.valor)).length), nota: `de ${pontos.length} escolas` },
      ]} />}
      {!ultima ? <Vazio titulo="Sem IDEB importado">Nenhum resultado do IDEB para esta etapa.</Vazio> : (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
          <Painel className="lg:col-span-2" titulo={`IDEB · ${ETAPAS[etapa as 5 | 9]}`} descricao="Resultado oficial da rede municipal por edição × meta projetada pelo INEP">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[480px] text-sm">
                <thead><tr className="border-b text-left text-xs text-muted-foreground"><th className="py-2 font-medium">Indicador</th>{linhas.map((l) => <th key={l.edicao} className="py-2 text-right font-medium tabular-nums">{l.edicao}</th>)}</tr></thead>
                <tbody>
                  <tr className="border-b border-border/60"><td className="py-3">Rede</td>{linhas.map((l) => <td key={l.edicao} className="py-3 text-right text-lg font-semibold tabular-nums">{fmt(Number(l.valor))}</td>)}</tr>
                  <tr><td className="py-3 text-muted-foreground">Meta</td>{linhas.map((l) => { const m = meta(l.ano_letivo); return <td key={l.edicao} className="py-3 text-right tabular-nums text-muted-foreground">{m != null ? fmt(Number(m)) : '—'}</td> })}</tr>
                </tbody>
              </table>
            </div>
          </Painel>
          <BlocoEscolas titulo={`IDEB ${ultima.edicao} por escola`} descricao={`Cor pela distância até o IDEB da rede (${fmt(Number(ultima.valor))}).`} pontos={pontos} referencia={Number(ultima.valor)} unidade="" escala={10}
            tabela={{ linhas: linhasTabela(esc.data ?? [], ultima.edicao, anterior?.edicao), coluna: `IDEB ${ultima.edicao}`, anterior: anterior?.edicao, arquivo: `ideb-${etapa}ano-${ultima.edicao}.csv` }} />
        </div>
      )}
    </>
  )
}

function Saeb({ inicial }: { inicial: number }) {
  const [etapa, setEtapa] = useState(inicial)
  const rede = useResultadosRede('SAEB')
  const esc = useResultadosEscola('SAEB', { ano: etapa, componente: 'lingua_portuguesa' })
  if (rede.isLoading) return <Skeleton className="h-96" />
  const linhas = (rede.data ?? []).filter((r) => r.ano_escolar === etapa)
  const serie = edicoes(linhas).map((e) => ({
    edicao: e,
    lp: Number(linhas.find((l) => l.edicao === e && l.componente === 'lingua_portuguesa')?.media_proficiencia ?? 0),
    mt: Number(linhas.find((l) => l.edicao === e && l.componente === 'matematica')?.media_proficiencia ?? 0),
  }))
  const ultima = serie.at(-1)
  const anterior = serie.at(-2)
  const pontos = (esc.data ?? []).filter((x) => x.edicao === ultima?.edicao && x.media_proficiencia !== null).map((x) => ({ ...x.escola, valor: Number(x.media_proficiencia) }))
  return (
    <>
      <SeletorEtapa valor={etapa} onMudar={setEtapa} />
      {ultima && <Resumo itens={[
        { rotulo: `Língua Portuguesa ${ultima.edicao}`, valor: fmt(ultima.lp), variacao: anterior ? ultima.lp - anterior.lp : undefined },
        { rotulo: `Matemática ${ultima.edicao}`, valor: fmt(ultima.mt), variacao: anterior ? ultima.mt - anterior.mt : undefined },
        { rotulo: 'Escolas avaliadas', valor: String(pontos.length) },
        { rotulo: 'Acima da rede (LP)', valor: String(pontos.filter((p) => p.valor >= ultima.lp).length), nota: `de ${pontos.length} escolas` },
      ]} />}
      {!ultima ? <Vazio titulo="Sem SAEB importado">Nenhum resultado do SAEB para esta etapa.</Vazio> : (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
          <Painel className="lg:col-span-2" titulo={`SAEB · ${ETAPAS[etapa as 5 | 9]}`} descricao="Proficiência média da rede municipal (escala SAEB)">
            <ChartContainer config={config} className="aspect-auto h-64 w-full">
              <BarChart data={serie} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
                <CartesianGrid vertical={false} strokeDasharray="2 4" />
                <XAxis dataKey="edicao" tickLine={false} axisLine={false} tickMargin={8} />
                <YAxis tickLine={false} axisLine={false} domain={[100, 'auto']} />
                <ChartTooltip content={<ChartTooltipContent />} />
                <Bar dataKey="lp" fill="var(--color-lp)" radius={[4, 4, 0, 0]} />
                <Bar dataKey="mt" fill="var(--color-mt)" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ChartContainer>
          </Painel>
          <BlocoEscolas titulo={`Língua Portuguesa · SAEB ${ultima.edicao} por escola`} descricao={`Proficiência média, comparada à da rede (${fmt(ultima.lp)}).`} pontos={pontos} referencia={ultima.lp} unidade=""
            tabela={{ linhas: linhasTabela(esc.data ?? [], ultima.edicao, anterior?.edicao, 'media_proficiencia'), coluna: 'Proficiência LP', anterior: anterior?.edicao, arquivo: `saeb-${etapa}ano-${ultima.edicao}.csv` }} />
        </div>
      )}
    </>
  )
}

function Sispae() {
  const [ano, setAno] = useState(2)
  const [comp, setComp] = useState('lp_escrita_leitura')
  const [escolhida, setEdicao] = useState<string>()
  const rede = useResultadosRede('SISPAE')
  const esc = useResultadosEscola('SISPAE', { ano, componente: comp })
  if (rede.isLoading) return <Skeleton className="h-96" />
  const comps = [...new Set((rede.data ?? []).filter((r) => r.ano_escolar === ano).map((r) => r.componente))]
  const componente = comps.includes(comp) ? comp : comps[0] ?? comp
  const linhas = (rede.data ?? []).filter((r) => r.ano_escolar === ano && r.componente === componente)
  const i = Math.max(0, linhas.findIndex((l) => l.edicao === escolhida))
  const ultima = escolhida && linhas.some((l) => l.edicao === escolhida) ? linhas[i] : linhas.at(-1)
  const anterior = linhas[linhas.indexOf(ultima!) - 1]
  const pontos = (esc.data ?? []).filter((x) => x.edicao === ultima?.edicao && x.valor !== null).map((x) => ({ ...x.escola, valor: Number(x.valor) }))
  return (
    <>
      <div className="mb-5 flex flex-wrap gap-2">
        <Seletor aria-label="Edição" value={ultima?.edicao ?? ''} onChange={(e) => setEdicao(e.target.value)} className="w-full sm:w-32">
          {[...linhas].reverse().map((l) => <option key={l.edicao} value={l.edicao}>{l.edicao}</option>)}
        </Seletor>
        <Seletor aria-label="Ano escolar" value={ano} onChange={(e) => setAno(+e.target.value)} className="w-full sm:w-32">
          <option value={2}>2º ano</option>
          <option value={5}>5º ano</option>
        </Seletor>
        <Seletor aria-label="Componente" value={componente} onChange={(e) => setComp(e.target.value)} className="w-full sm:w-72">
          {comps.map((c) => <option key={c} value={c}>{COMPONENTES[c] ?? c}</option>)}
        </Seletor>
      </div>
      {ultima && <Resumo itens={[
        { rotulo: `Adequado + avançado ${ultima.edicao}`, valor: `${fmt(Number(ultima.valor))}%`, variacao: anterior ? Number(ultima.valor) - Number(anterior.valor) : undefined, unidade: ' p.p.' },
        { rotulo: 'Proficiência média', valor: fmt(Number(ultima.media_proficiencia)), variacao: anterior?.media_proficiencia != null && ultima.media_proficiencia != null ? Number(ultima.media_proficiencia) - Number(anterior.media_proficiencia) : undefined },
        { rotulo: 'Participação', valor: ultima.percentual_avaliados != null ? `${fmt(Number(ultima.percentual_avaliados))}%` : '—', nota: 'estudantes avaliados' },
        { rotulo: 'Escolas abaixo da rede', valor: String(pontos.filter((p) => p.valor < Number(ultima.valor)).length), nota: `de ${pontos.length} escolas` },
      ]} />}
      {!ultima ? <Vazio titulo="Sem SisPAE importado">Nenhum resultado do SisPAE para este ano.</Vazio> : (
        <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-2">
          <Painel titulo="Evolução da rede" descricao="Clique numa edição para vê-la">
            <table className="w-full text-sm">
              <thead><tr className="border-b text-left text-xs text-muted-foreground"><th className="py-2 font-medium">Edição</th><th className="py-2 text-right font-medium">Adequado + avançado</th><th className="py-2 text-right font-medium">Proficiência</th><th className="py-2 text-right font-medium">Participação</th></tr></thead>
              <tbody>
                {linhas.map((l) => (
                  <tr key={l.edicao} onClick={() => setEdicao(l.edicao)} className={`cursor-pointer border-b border-border/60 transition-colors last:border-0 hover:bg-muted ${l.edicao === ultima.edicao ? 'bg-muted font-semibold' : ''}`}>
                    <td className="py-3">{l.edicao}</td>
                    <td className="py-3 text-right text-lg font-semibold tabular-nums">{fmt(Number(l.valor))}%</td>
                    <td className="py-3 text-right tabular-nums">{fmt(Number(l.media_proficiencia))}</td>
                    <td className="py-3 text-right tabular-nums text-muted-foreground">{l.percentual_avaliados != null ? `${fmt(Number(l.percentual_avaliados))}%` : '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Painel>
          <Painel titulo={`Padrões de desempenho · ${ultima.edicao}`} descricao="Estudantes da rede por padrão">
            <BarraNiveis niveis={NIVEIS.padrao} valores={vetor(ultima.distribuicao_niveis, NIVEIS.padrao)} />
          </Painel>
          <BlocoEscolas titulo={`Escolas · SisPAE ${ultima.edicao}`} descricao={`% no padrão adequado ou avançado, comparado à rede (${fmt(Number(ultima.valor))}%).`} pontos={pontos} referencia={Number(ultima.valor)} unidade="%"
            tabela={{ linhas: linhasTabela(esc.data ?? [], ultima.edicao, anterior?.edicao), coluna: 'Adequado + avançado', anterior: anterior?.edicao, arquivo: `sispae-${ano}ano-${componente}-${ultima.edicao}.csv` }} />
        </div>
      )}
    </>
  )
}
