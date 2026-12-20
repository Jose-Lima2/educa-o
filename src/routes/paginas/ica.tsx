import { useState } from 'react'
import { faixaKpi, Kpi, TabelaEscolas, Variacao, type LinhaEscola } from '@/components/carta/acompanhamento'
import { CabecalhoPagina } from '@/components/carta/cabecalho'
import { fmt } from '@/components/carta/escala'
import { EscolaDetalhe } from '@/components/carta/escola-detalhe'
import { EvolucaoMeta } from '@/components/carta/evolucao'
import { MapaDaRede } from '@/components/carta/mapa-da-rede'
import { Painel, Vazio } from '@/components/carta/painel'
import { RankingEscolas } from '@/components/carta/ranking'
import { ReguaMeta } from '@/components/carta/regua-meta'
import { Skeleton } from '@/components/ui/skeleton'
import { cn } from '@/lib/utils'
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
  const [sel, setSel] = useState<Escola | null>(null)
  const ica = useIca()
  const sispae = useResultadosEscola('SISPAE', { ano: 2, componente: 'lp_escrita_leitura' })
  const lista = edicoes(sispae.data)
  const edicao = lista.at(-1)
  const anterior = lista.at(-2)
  const valor = (e?: string) => new Map((sispae.data ?? []).filter((x) => x.edicao === e && x.valor !== null).map((x) => [x.escola.id, Number(x.valor)]))
  const antes = valor(anterior)
  const daEdicao = (sispae.data ?? []).filter((x) => x.edicao === edicao)
  const ref = ica.meta ?? ica.resultado
  const tabela: LinhaEscola[] = daEdicao.map((x) => ({ escola: x.escola, estudantes: x.participantes ?? 0, colunas: [x.valor === null ? undefined : Number(x.valor)], antes: antes.get(x.escola.id) }))
  const naMeta = ref === undefined ? 0 : tabela.filter((l) => (l.colunas[0] ?? -1) >= ref).length
  const passado = ica.serie.filter((s) => s.resultado !== undefined && s.ano < ica.anoAtual).at(-1)
  const dif = ica.resultado !== undefined && ica.meta !== undefined ? ica.resultado - ica.meta : undefined

  return (
    <>
      <CabecalhoPagina titulo="ICA · resultados do município e das escolas" descricao="Percentual de crianças alfabetizadas ao fim do 2º ano, comparado às metas anuais até 2030." />
      {ica.resultado !== undefined && (
        <dl className={faixaKpi}>
          <Kpi rotulo={`ICA ${ica.anoAtual}`} valor={`${fmt(ica.resultado)}%`} nota={passado ? <><Variacao atual={ica.resultado} antes={passado.resultado} /> pts vs. {passado.ano}</> : 'primeiro resultado'} />
          <Kpi rotulo={`Meta ${ica.anoAtual}`} valor={ica.meta !== undefined ? `${fmt(ica.meta)}%` : '—'} nota={dif === undefined ? 'sem meta pactuada' : dif >= 0 ? <span className="font-semibold text-[#248a57]">Batida: +{fmt(dif)} pts</span> : <span className="font-semibold text-[color-mix(in_srgb,var(--h-2),black_25%)]">Faltam {fmt(-dif)} pts</span>} />
          <Kpi rotulo="Participação" valor={ica.participacao != null ? `${fmt(Number(ica.participacao))}%` : '—'} nota="estudantes avaliados" />
          <Kpi rotulo="Escolas na meta" valor={<>{naMeta}<span className="text-base text-muted-foreground">/{tabela.length}</span></>} nota={edicao ? `SisPAE ${edicao} · 2º ano` : 'sem dados por escola'} />
        </dl>
      )}
      <BlocoIca limiteRanking={10} />
      {ica.serie.length > 0 && (
        <Painel className="mt-5" titulo="Ano a ano" descricao={`Meta pactuada e resultado medido até ${ica.anoFinal}`}>
          <div className="-mx-5 overflow-x-auto sm:-mx-6">
            <table className="w-full min-w-[30rem] text-sm">
              <thead>
                <tr className="border-y text-left text-xs text-muted-foreground [&>th]:px-3 [&>th]:py-2 [&>th]:font-semibold [&>th:first-child]:pl-5 sm:[&>th:first-child]:pl-6 [&>th:last-child]:pr-5 sm:[&>th:last-child]:pr-6">
                  <th>Ano</th><th className="text-right">Meta</th><th className="text-right">Resultado</th><th className="text-right">Diferença</th><th className="text-right">Situação</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {ica.serie.map((s) => {
                  const d = s.resultado !== undefined && s.meta !== undefined ? s.resultado - s.meta : undefined
                  return (
                    <tr key={s.ano} className={cn('[&>td]:px-3 [&>td]:py-2.5 [&>td:first-child]:pl-5 sm:[&>td:first-child]:pl-6 [&>td:last-child]:pr-5 sm:[&>td:last-child]:pr-6', s.ano === ica.anoAtual && 'bg-muted/60')}>
                      <td className="font-semibold tabular-nums">{s.ano}</td>
                      <td className="text-right tabular-nums text-muted-foreground">{s.meta !== undefined ? `${fmt(s.meta)}%` : '—'}</td>
                      <td className="text-right font-semibold tabular-nums">{s.resultado !== undefined ? `${fmt(s.resultado)}%` : '—'}</td>
                      <td className="text-right"><Variacao atual={s.resultado} antes={s.meta} /></td>
                      <td className="text-right">
                        {d === undefined
                          ? <span className="text-xs text-muted-foreground">{s.resultado === undefined ? 'a medir' : 'sem meta'}</span>
                          : <span className={cn('rounded-full px-2.5 py-1 text-xs font-semibold', d >= 0 ? 'bg-[#e3f5ea] text-[#248a57]' : 'bg-[color-mix(in_srgb,var(--h-2)_15%,white)] text-[color-mix(in_srgb,var(--h-2),black_25%)]')}>{d >= 0 ? 'Meta batida' : 'Abaixo da meta'}</span>}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </Painel>
      )}
      {tabela.length > 0 && (
        <Painel className="mt-5" titulo="Todas as escolas · 2º ano" descricao={`SisPAE ${edicao}: % no padrão adequado ou avançado em Língua Portuguesa. ${naMeta} de ${tabela.length} escolas atingem a meta do ICA (${fmt(ref ?? 0)}%).`}>
          <TabelaEscolas linhas={tabela} colunas={['Adequado ou avançado']} rotuloVariacao={anterior ? `vs. ${anterior}` : 'Variação'} arquivo={`ica-escolas-sispae-${edicao}.csv`} onSelecionar={setSel} />
        </Painel>
      )}
      <EscolaDetalhe escola={sel} onFechar={() => setSel(null)} />
    </>
  )
}
