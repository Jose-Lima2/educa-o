import { useState } from 'react'
import { BarraNiveis } from '@/components/carta/barra-niveis'
import { CabecalhoPagina } from '@/components/carta/cabecalho'
import { Seletor } from '@/components/carta/campo'
import { EscolaDetalhe } from '@/components/carta/escola-detalhe'
import { fmt } from '@/components/carta/escala'
import { MapaDaRede } from '@/components/carta/mapa-da-rede'
import { Painel, Vazio } from '@/components/carta/painel'
import { RankingEscolas } from '@/components/carta/ranking'
import { Skeleton } from '@/components/ui/skeleton'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { edicoes, NIVEIS, rotuloEdicao, somar, useResultadosEscola, vetor, type Escola, type Ponto } from '@/lib/dados'

const pct = (n: number[], i: number) => (n[i]! / (n.reduce((a, b) => a + b, 0) || 1)) * 100

export default function Sondagem() {
  const [ano, setAno] = useState(2)
  const [escolhida, setEdicao] = useState<string>()
  const [sel, setSel] = useState<Escola | null>(null)
  const r = useResultadosEscola('SEA', { ano })
  const lista = edicoes(r.data)
  // Padrão: a sondagem mais recente com ao menos metade das escolas (mês em curso pode estar incompleto)
  const qtd = (e: string) => (r.data ?? []).filter((x) => x.edicao === e && x.componente === 'escrita').length
  const maximo = Math.max(0, ...lista.map(qtd))
  const edicao = escolhida && lista.includes(escolhida) ? escolhida : lista.findLast((e) => qtd(e) >= maximo / 2)
  const daEdicao = (r.data ?? []).filter((x) => x.edicao === edicao)
  const soma = (comp: 'escrita' | 'leitura') => somar(daEdicao.filter((x) => x.componente === comp).map((x) => vetor(x.distribuicao_niveis, NIVEIS[comp])), 4)
  const escrita = soma('escrita')
  const leitura = soma('leitura')
  const referencia = pct(escrita, 3)
  // Comparação com a sondagem anterior (mesmo ano escolar)
  const anterior = lista[lista.indexOf(edicao ?? '') - 1]
  const antes = (comp: 'escrita' | 'leitura') => anterior ? pct(somar((r.data ?? []).filter((x) => x.edicao === anterior && x.componente === comp).map((x) => vetor(x.distribuicao_niveis, NIVEIS[comp])), 4), 3) : undefined
  const variacao = (atual: number, v?: number) => v === undefined ? '' : ` · ${atual - v >= 0 ? '▲' : '▼'} ${fmt(Math.abs(atual - v))} pts vs. ${rotuloEdicao(anterior!)}`
  const pontos: Ponto[] = daEdicao.filter((x) => x.componente === 'escrita' && x.valor !== null).map((x) => ({ ...x.escola, valor: Number(x.valor) }))

  return (
    <>
      <CabecalhoPagina
        titulo="Sondagem do Sistema de Escrita Alfabética"
        descricao="Hipóteses de escrita e níveis de leitura dos estudantes, nas sondagens aplicadas pelas escolas."
        filtros={
          <>
            <Seletor aria-label="Mês da sondagem" value={edicao ?? ''} onChange={(e) => setEdicao(e.target.value)} className="w-40 bg-card">
              {[...lista].reverse().map((e) => <option key={e} value={e}>{rotuloEdicao(e)}</option>)}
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
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
          <Painel titulo="Escrita" descricao={`${fmt(referencia)}% dos estudantes já escrevem alfabeticamente${variacao(referencia, antes('escrita'))}`}>
            <BarraNiveis niveis={NIVEIS.escrita} valores={escrita} />
          </Painel>
          <Painel titulo="Leitura" descricao={`${fmt(pct(leitura, 3))}% já leem o texto${variacao(pct(leitura, 3), antes('leitura'))}`}>
            <BarraNiveis niveis={NIVEIS.leitura} valores={leitura} />
          </Painel>
          <Painel className="lg:col-span-2" titulo="Estudantes alfabéticos por escola" descricao={`${pontos.length} escolas em ${rotuloEdicao(edicao)}. Cor pela distância até a média da rede (${fmt(referencia)}%).`}>
            <div className="grid grid-cols-1 gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)]">
              <MapaDaRede pontos={pontos} meta={referencia} onSelecionar={setSel} />
              <RankingEscolas pontos={pontos} meta={referencia} rotuloMeta="Até a média" limite={10} onSelecionar={setSel} />
            </div>
          </Painel>
        </div>
      )}
      <EscolaDetalhe escola={sel} onFechar={() => setSel(null)} />
    </>
  )
}
