import { useState } from 'react'
import { edicaoPadrao, faixaKpi, Evolucao, Kpi, TabelaEscolas, Variacao, type LinhaEscola } from '@/components/carta/acompanhamento'
import { BarraNiveis } from '@/components/carta/barra-niveis'
import { CabecalhoPagina } from '@/components/carta/cabecalho'
import { Seletor } from '@/components/carta/campo'
import { EscolaDetalhe } from '@/components/carta/escola-detalhe'
import { fmt, fmtInt } from '@/components/carta/escala'
import { MapaDaRede } from '@/components/carta/mapa-da-rede'
import { Painel, Vazio } from '@/components/carta/painel'
import { RankingEscolas } from '@/components/carta/ranking'
import { Skeleton } from '@/components/ui/skeleton'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { edicoes, NIVEIS, rotuloEdicao, somar, useEscolas, useResultadosEscola, vetor, type Escola, type Ponto } from '@/lib/dados'

type Comp = 'escrita' | 'leitura'
const pct = (n: number[], i: number) => (n[i]! / (n.reduce((a, b) => a + b, 0) || 1)) * 100

export default function Sondagem() {
  const [ano, setAno] = useState(2)
  const [escolhida, setEdicao] = useState<string>()
  const [sel, setSel] = useState<Escola | null>(null)
  const r = useResultadosEscola('SEA', { ano })
  const totalEscolas = useEscolas().data?.length
  const dados = r.data ?? []
  const lista = edicoes(r.data)
  const qtd = (e: string) => dados.filter((x) => x.edicao === e && x.componente === 'escrita').length
  const edicao = escolhida && lista.includes(escolhida) ? escolhida : edicaoPadrao(lista, qtd)
  const anterior = lista[lista.indexOf(edicao ?? '') - 1]

  const linhas = (e: string | undefined, c: Comp) => dados.filter((x) => x.edicao === e && x.componente === c)
  const rede = (e: string | undefined, c: Comp) => somar(linhas(e, c).map((x) => vetor(x.distribuicao_niveis, NIVEIS[c])), 4)
  const taxa = (e: string | undefined, c: Comp) => (e && linhas(e, c).length ? pct(rede(e, c), 3) : undefined)
  const escrita = rede(edicao, 'escrita')
  const leitura = rede(edicao, 'leitura')
  const alfabeticos = pct(escrita, 3)
  const estudantes = escrita.reduce((a, b) => a + b, 0)
  const pontos: Ponto[] = linhas(edicao, 'escrita').filter((x) => x.valor !== null).map((x) => ({ ...x.escola, valor: Number(x.valor) }))

  // Evolução: as edições do ano letivo selecionado, mais recentes embaixo
  const serie = lista.filter((e) => e.slice(0, 4) === edicao?.slice(0, 4)).map((e) => ({ edicao: e, valores: [taxa(e, 'escrita'), taxa(e, 'leitura')] }))

  const antes = new Map(linhas(anterior, 'escrita').map((x) => [x.escola.id, x.valor === null ? undefined : Number(x.valor)]))
  const leit = new Map(linhas(edicao, 'leitura').map((x) => [x.escola.id, x.valor === null ? undefined : Number(x.valor)]))
  const tabela: LinhaEscola[] = linhas(edicao, 'escrita').map((x) => ({
    escola: x.escola,
    estudantes: x.participantes ?? 0,
    colunas: [x.valor === null ? undefined : Number(x.valor), leit.get(x.escola.id)],
    antes: antes.get(x.escola.id),
  }))
  const caiu = tabela.filter((l) => l.antes !== undefined && l.colunas[0] !== undefined && l.colunas[0] < l.antes).length

  return (
    <>
      <CabecalhoPagina
        titulo="Sondagem do Sistema de Escrita Alfabética"
        descricao="Hipóteses de escrita e níveis de leitura dos estudantes, nas sondagens aplicadas pelas escolas."
        filtros={
          <>
            <Seletor aria-label="Mês da sondagem" value={edicao ?? ''} onChange={(e) => setEdicao(e.target.value)} className="w-52 bg-card">
              {[...lista].reverse().map((e) => <option key={e} value={e}>{rotuloEdicao(e)} · {qtd(e)} escolas</option>)}
            </Seletor>
            <Tabs value={String(ano)} onValueChange={(v) => setAno(+v)}>
              <TabsList>
                <TabsTrigger value="1">1º ano</TabsTrigger>
                <TabsTrigger value="2">2º ano</TabsTrigger>
              </TabsList>
            </Tabs>
          </>
        }
      />
      {r.isLoading ? <Skeleton className="h-96" /> : !edicao ? (
        <Vazio titulo="Nenhuma sondagem registrada">Os resultados aparecem aqui quando as escolas lançarem a sondagem ou quando ela for importada.</Vazio>
      ) : (
        <>
          <dl className={faixaKpi}>
            <Kpi rotulo="Escolas que lançaram" valor={<>{qtd(edicao)}{totalEscolas ? <span className="text-base text-muted-foreground">/{totalEscolas}</span> : null}</>} nota={rotuloEdicao(edicao)} />
            <Kpi rotulo="Estudantes avaliados" valor={fmtInt(estudantes)} nota={`${ano}º ano`} />
            <Kpi rotulo="Escrita alfabética" valor={`${fmt(alfabeticos)}%`} nota={anterior ? <><Variacao atual={alfabeticos} antes={taxa(anterior, 'escrita')} /> pts vs. {rotuloEdicao(anterior)}</> : 'primeira sondagem'} />
            <Kpi rotulo="Leem o texto" valor={`${fmt(pct(leitura, 3))}%`} nota={anterior ? <><Variacao atual={pct(leitura, 3)} antes={taxa(anterior, 'leitura')} /> pts vs. {rotuloEdicao(anterior)}</> : 'primeira sondagem'} />
          </dl>

          <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-3">
            <Painel titulo="Escrita" descricao="Hipóteses de escrita da rede">
              <BarraNiveis niveis={NIVEIS.escrita} valores={escrita} />
            </Painel>
            <Painel titulo="Leitura" descricao="Níveis de leitura da rede">
              <BarraNiveis niveis={NIVEIS.leitura} valores={leitura} />
            </Painel>
            <Painel titulo={`Evolução em ${edicao.slice(0, 4)}`} descricao="Clique num mês para vê-lo">
              <Evolucao serie={serie} atual={edicao} onEscolher={setEdicao} rotulos={['Escrita alfabética', 'Leem o texto']} />
            </Painel>
            <Painel className="lg:col-span-3" titulo="Estudantes alfabéticos por escola" descricao={`${pontos.length} escolas em ${rotuloEdicao(edicao)}. Cor pela distância até a média da rede (${fmt(alfabeticos)}%).`}>
              <div className="grid grid-cols-1 gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)]">
                <MapaDaRede pontos={pontos} meta={alfabeticos} onSelecionar={setSel} />
                <RankingEscolas pontos={pontos} meta={alfabeticos} rotuloMeta="Até a média" limite={10} onSelecionar={setSel} />
              </div>
            </Painel>
            <Painel className="lg:col-span-3" titulo="Todas as escolas" descricao={anterior && caiu ? `${caiu} ${caiu > 1 ? 'escolas tiveram' : 'escola teve'} menos estudantes alfabéticos que em ${rotuloEdicao(anterior)}.` : `Resultado de cada escola em ${rotuloEdicao(edicao)}. Clique para ver os detalhes.`}>
              <TabelaEscolas linhas={tabela} colunas={['Escrita alfabética', 'Leem o texto']} rotuloVariacao={anterior ? `vs. ${rotuloEdicao(anterior)}` : 'Variação'} arquivo={`sondagem-${ano}ano-${edicao}.csv`} onSelecionar={setSel} />
            </Painel>
          </div>
        </>
      )}
      <EscolaDetalhe escola={sel} onFechar={() => setSel(null)} />
    </>
  )
}
