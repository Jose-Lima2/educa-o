import { useState } from 'react'
import { faixaKpi, Evolucao, Kpi, TabelaEscolas, Variacao, type LinhaEscola } from '@/components/carta/acompanhamento'
import { BarraNiveis } from '@/components/carta/barra-niveis'
import { CabecalhoPagina } from '@/components/carta/cabecalho'
import { Seletor } from '@/components/carta/campo'
import { EscolaDetalhe } from '@/components/carta/escola-detalhe'
import { fmt, fmtInt } from '@/components/carta/escala'
import { MapaDaRede } from '@/components/carta/mapa-da-rede'
import { Painel, Vazio } from '@/components/carta/painel'
import { RankingEscolas } from '@/components/carta/ranking'
import { Skeleton } from '@/components/ui/skeleton'
import { edicoes, NIVEIS, rotuloEdicao, somar, useEscolas, useResultadosEscola, useResultadosRede, vetor, type Escola, type Ponto } from '@/lib/dados'

// % de leitores (iniciantes + fluentes) e de pré-leitores 1 numa distribuição de níveis
const leitoresDe = (n: number[]) => ((n[4]! + n[5]!) / (n.reduce((a, b) => a + b, 0) || 1)) * 100
const preLeitor1De = (n: number[]) => (n[0]! / (n.reduce((a, b) => a + b, 0) || 1)) * 100

export default function Fluencia() {
  const [escolhida, setEdicao] = useState<string>()
  const [sel, setSel] = useState<Escola | null>(null)
  const esc = useResultadosEscola('FLUENCIA', { ano: 2 })
  const rede = useResultadosRede('FLUENCIA')
  const totalEscolas = useEscolas().data?.length
  const dados = esc.data ?? []
  const lista = edicoes(esc.data)
  const edicao = escolhida && lista.includes(escolhida) ? escolhida : lista.at(-1)
  const anterior = lista[lista.indexOf(edicao ?? '') - 1]

  // Níveis da rede: o resultado oficial quando existe; senão, a soma das escolas
  const niveisDe = (e?: string) => {
    const oficial = rede.data?.find((x) => x.edicao === e)
    return oficial ? vetor(oficial.distribuicao_niveis, NIVEIS.fluencia) : somar(dados.filter((x) => x.edicao === e).map((x) => vetor(x.distribuicao_niveis, NIVEIS.fluencia)), 6)
  }
  const oficial = rede.data?.find((x) => x.edicao === edicao)
  const niveis = niveisDe(edicao)
  const total = niveis.reduce((a, b) => a + b, 0)
  const leitores = leitoresDe(niveis)
  const daEdicao = dados.filter((x) => x.edicao === edicao)
  const pontos: Ponto[] = daEdicao.filter((x) => x.valor !== null).map((x) => ({ ...x.escola, valor: Number(x.valor) }))
  const serie = lista.map((e) => { const n = niveisDe(e); return { edicao: e, valores: [leitoresDe(n), preLeitor1De(n)] } })

  const antes = new Map(dados.filter((x) => x.edicao === anterior).map((x) => [x.escola.id, x.valor === null ? undefined : Number(x.valor)]))
  const tabela: LinhaEscola[] = daEdicao.map((x) => {
    const n = vetor(x.distribuicao_niveis, NIVEIS.fluencia)
    return { escola: x.escola, estudantes: x.participantes ?? 0, colunas: [x.valor === null ? undefined : Number(x.valor), preLeitor1De(n)], antes: antes.get(x.escola.id) }
  })
  const criticas = tabela.filter((l) => (l.colunas[1] ?? 0) >= 20).length

  return (
    <>
      <CabecalhoPagina
        titulo="Fluência leitora · 2º ano"
        descricao="Avaliação de fluência: do pré-leitor ao leitor fluente, por escola."
        filtros={
          <Seletor aria-label="Edição" value={edicao ?? ''} onChange={(e) => setEdicao(e.target.value)} className="w-44 bg-card">
            {[...lista].reverse().map((e) => <option key={e} value={e}>{rotuloEdicao(e)}</option>)}
          </Seletor>
        }
      />
      {esc.isLoading ? <Skeleton className="h-96" /> : !edicao ? (
        <Vazio titulo="Nenhuma avaliação de fluência registrada">Os resultados aparecem aqui após a importação ou o lançamento pelas escolas.</Vazio>
      ) : (
        <>
          <dl className={faixaKpi}>
            <Kpi rotulo="Escolas avaliadas" valor={<>{daEdicao.length}{totalEscolas ? <span className="text-base text-muted-foreground">/{totalEscolas}</span> : null}</>} nota={rotuloEdicao(edicao)} />
            <Kpi rotulo="Estudantes avaliados" valor={fmtInt(total)} nota={oficial?.percentual_avaliados != null ? `${fmt(Number(oficial.percentual_avaliados))}% de participação` : '2º ano'} />
            <Kpi rotulo="Leitores" valor={`${fmt(leitores)}%`} nota={anterior ? <><Variacao atual={leitores} antes={leitoresDe(niveisDe(anterior))} /> pts vs. {rotuloEdicao(anterior)}</> : 'iniciantes + fluentes'} />
            <Kpi rotulo="Pré-leitor 1" valor={`${fmt(preLeitor1De(niveis))}%`} nota="ainda não leem palavras" />
          </dl>

          <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
            <Painel titulo="Níveis de fluência da rede" descricao={rotuloEdicao(edicao)}>
              <BarraNiveis niveis={NIVEIS.fluencia} valores={niveis} />
            </Painel>
            <Painel titulo="Evolução por edição" descricao="Entrada e saída de cada ano. Clique para ver.">
              <Evolucao serie={serie} atual={edicao} onEscolher={setEdicao} rotulos={['Leitores', 'Pré-leitor 1']} cores={['var(--primary)', 'var(--h-2)']} />
            </Painel>
            <Painel className="lg:col-span-2" titulo="Leitores iniciantes + fluentes por escola" descricao={`Cor pela distância até a média da rede (${fmt(leitores)}%).`}>
              <div className="grid grid-cols-1 gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)]">
                <MapaDaRede pontos={pontos} meta={leitores} onSelecionar={setSel} />
                <RankingEscolas pontos={pontos} meta={leitores} rotuloMeta="Até a média" limite={10} onSelecionar={setSel} />
              </div>
            </Painel>
            <Painel className="lg:col-span-2" titulo="Todas as escolas" descricao={criticas ? `${criticas} ${criticas > 1 ? 'escolas têm' : 'escola tem'} 20% ou mais dos estudantes como pré-leitor 1.` : `Resultado de cada escola em ${rotuloEdicao(edicao)}. Clique para ver os detalhes.`}>
              <TabelaEscolas linhas={tabela} colunas={['Leitores', 'Pré-leitor 1']} rotuloVariacao={anterior ? `vs. ${rotuloEdicao(anterior)}` : 'Variação'} arquivo={`fluencia-${edicao}.csv`} onSelecionar={setSel} />
            </Painel>
          </div>
        </>
      )}
      <EscolaDetalhe escola={sel} onFechar={() => setSel(null)} />
    </>
  )
}
