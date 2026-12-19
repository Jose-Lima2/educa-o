import { useState } from 'react'
import { CabecalhoPagina } from '@/components/carta/cabecalho'
import { EscolaDetalhe } from '@/components/carta/escola-detalhe'
import { EvolucaoMeta } from '@/components/carta/evolucao'
import { MapaDaRede } from '@/components/carta/mapa-da-rede'
import { Painel, Vazio } from '@/components/carta/painel'
import { RankingEscolas } from '@/components/carta/ranking'
import { ReguaMeta } from '@/components/carta/regua-meta'
import { Skeleton } from '@/components/ui/skeleton'
import { edicoes, useMetasRede, useResultadosEscola, useResultadosRede, type Escola, type Ponto } from '@/lib/dados'

// ICA do município (fonte oficial) + metas anuais pactuadas até 2030
export function useIca() {
  const rede = useResultadosRede('CNCA')
  const metas = useMetasRede('CNCA')
  const meta = new Map((metas.data ?? []).map((m) => [m.ano_letivo, Number(m.valor_meta)]))
  const resultado = new Map((rede.data ?? []).map((r) => [r.ano_letivo, Number(r.valor)]))
  const anos = [...new Set([...meta.keys(), ...resultado.keys()])].sort()
  const anoAtual = Math.max(0, ...resultado.keys())
  return {
    carregando: rede.isLoading || metas.isLoading,
    serie: anos.map((ano) => ({ ano, meta: meta.get(ano), resultado: resultado.get(ano) })),
    anoAtual,
    resultado: resultado.get(anoAtual),
    meta: meta.get(anoAtual),
    anoFinal: anos.at(-1),
    metaFinal: meta.get(anos.at(-1) ?? 0),
    participacao: rede.data?.find((r) => r.ano_letivo === anoAtual)?.percentual_avaliados,
  }
}

// O ICA só é publicado para o município. Por escola, o retrato mais próximo é o
// SisPAE do 2º ano (LP): % de estudantes no padrão adequado ou avançado.
export function useEscolas2Ano() {
  const r = useResultadosEscola('SISPAE', { ano: 2, componente: 'lp_escrita_leitura' })
  const edicao = edicoes(r.data).at(-1)
  const pontos: Ponto[] = (r.data ?? []).filter((x) => x.edicao === edicao && x.valor !== null).map((x) => ({ ...x.escola, valor: Number(x.valor) }))
  return { carregando: r.isLoading, edicao, pontos }
}

// Bloco reutilizado: visão do ICA (régua + evolução + mapa + ranking)
export function BlocoIca({ limiteRanking }: { limiteRanking?: number }) {
  const [sel, setSel] = useState<Escola | null>(null)
  const ica = useIca()
  const esc = useEscolas2Ano()
  if (ica.carregando) return <Skeleton className="h-96" />
  if (ica.resultado === undefined) return <Vazio titulo="Sem resultado do ICA">Ainda não há resultado do Indicador Criança Alfabetizada importado para este município.</Vazio>
  const ref = ica.meta ?? ica.resultado

  return (
    <div className="grid grid-cols-1 gap-5 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.35fr)]">
      <div className="grid grid-cols-1 content-start gap-5">
        <Painel titulo="Crianças alfabetizadas no 2º ano" descricao={`Indicador Criança Alfabetizada (ICA) · rede municipal · ${ica.anoAtual}`}>
          {ica.meta !== undefined ? (
            <ReguaMeta rotulo="Resultado da rede" resultado={ica.resultado} meta={ica.meta} anoMeta={ica.anoAtual} metaFinal={ica.metaFinal} anoFinal={ica.anoFinal} />
          ) : (
            <p className="text-5xl font-semibold tabular-nums">{ica.resultado.toLocaleString('pt-BR')}%</p>
          )}
        </Painel>
        <Painel titulo={`Rumo à meta de ${ica.anoFinal}`} descricao="Meta pactuada × resultado medido">
          <EvolucaoMeta dados={ica.serie} anoAtual={ica.anoAtual} dominio={[30, 100]} />
        </Painel>
      </div>
      <Painel className="self-start" titulo="Mapa das escolas · 2º ano" descricao={esc.edicao ? `SisPAE ${esc.edicao}: % no padrão adequado ou avançado em Língua Portuguesa, comparado à meta do ICA (${ref.toLocaleString('pt-BR')}%). Clique para abrir.` : 'Sem resultado por escola importado.'}>
        {esc.pontos.length ? <MapaDaRede pontos={esc.pontos} meta={ref} onSelecionar={setSel} /> : <Vazio titulo="Sem dados por escola">Importe o SisPAE ou lance os resultados das escolas.</Vazio>}
      </Painel>
      {esc.pontos.length > 0 && (
        <Painel className="xl:col-span-2" titulo="Escolas mais distantes da meta" descricao="Comece por elas: ordenadas do menor para o maior resultado">
          <RankingEscolas pontos={esc.pontos} meta={ref} rotuloMeta="Até a meta" limite={limiteRanking} onSelecionar={setSel} />
        </Painel>
      )}
      <EscolaDetalhe escola={sel} onFechar={() => setSel(null)} />
    </div>
  )
}

export default function Ica() {
  return (
    <>
      <CabecalhoPagina titulo="ICA · resultados do município e das escolas" descricao="Percentual de crianças alfabetizadas ao fim do 2º ano, comparado às metas anuais até 2030." />
      <BlocoIca />
    </>
  )
}
