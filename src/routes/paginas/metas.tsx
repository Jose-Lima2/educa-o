import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { ArrowRight, Target } from 'lucide-react'
import { Link } from 'react-router'
import { Button } from '@/components/ui/button'
import { CabecalhoPagina } from '@/components/carta/cabecalho'
import { faixa, fmt } from '@/components/carta/escala'
import { EvolucaoMeta } from '@/components/carta/evolucao'
import { Painel, Secao, Vazio } from '@/components/carta/painel'
import { corValor, nomeAno, unid } from '@/components/carta/metas'
import { ReguaMeta } from '@/components/carta/regua-meta'
import { Skeleton } from '@/components/ui/skeleton'
import { useEscolas, useMunicipio, useResultadosRede } from '@/lib/dados'
import { NOME_SEGMENTO } from '@/lib/permissoes'
import { supabase } from '@/lib/supabase'
import { useIca } from './ica'

export default function Metas() {
  const ica = useIca()
  const ideb = useResultadosRede('IDEB')
  const saeb = useResultadosRede('SAEB')
  const idebAi = (ideb.data ?? []).filter((r) => r.ano_escolar === 5).at(-1)
  const saeb5 = (saeb.data ?? []).filter((r) => r.ano_escolar === 5)
  const ultSaeb = saeb5.at(-1)?.edicao
  const prof = (c: string) => saeb5.find((r) => r.edicao === ultSaeb && r.componente === c)?.media_proficiencia
  if (ica.carregando) return <Skeleton className="h-96" />
  return (
    <>
      <CabecalhoPagina titulo="Metas e resultados" descricao="Metas pactuadas pela rede e o resultado oficial medido em cada indicador." filtros={<Button asChild className="h-10 px-5"><Link to="/anos-iniciais/metas"><Target /> Definir metas das escolas</Link></Button>} />
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
        <Painel titulo="Alfabetização (ICA)" descricao="Crianças alfabetizadas ao fim do 2º ano · rede municipal">
          {ica.resultado !== undefined && ica.meta !== undefined ? (
            <ReguaMeta rotulo={`Resultado ${ica.anoAtual}`} resultado={ica.resultado} meta={ica.meta} anoMeta={ica.anoAtual} metaFinal={ica.metaFinal} anoFinal={ica.anoFinal} />
          ) : <Vazio titulo="Sem resultado do ICA">Nenhum resultado oficial importado.</Vazio>}
          <div className="mt-6"><EvolucaoMeta dados={ica.serie} anoAtual={ica.anoAtual} dominio={[30, 100]} /></div>
        </Painel>
        <Painel titulo="Metas anuais do ICA">
          <ol className="divide-y">
            {ica.serie.map(({ ano, meta, resultado }) => {
              const f = resultado !== undefined && meta !== undefined ? faixa(resultado, meta) : null
              return (
                <li key={ano} className="flex items-center gap-4 py-2.5">
                  <span className="w-12 text-sm text-muted-foreground tabular-nums">{ano}</span>
                  <span className="flex-1 text-lg font-semibold tabular-nums">{meta !== undefined ? `${fmt(meta)}%` : '—'}</span>
                  {resultado !== undefined ? (
                    <span className="flex items-center gap-2 text-sm tabular-nums">
                      {f && <span className="size-2.5 rounded-full" style={{ background: f.cor }} />}
                      {fmt(resultado)}% medido
                    </span>
                  ) : <span className="text-sm text-muted-foreground">a medir</span>}
                </li>
              )
            })}
          </ol>
        </Painel>
        <Painel titulo="IDEB · anos iniciais" descricao="Resultado oficial mais recente da rede municipal">
          {idebAi ? (
            <p className="text-[3rem] leading-none font-bold tracking-[-0.03em] tabular-nums">{fmt(Number(idebAi.valor))}<span className="ml-2 text-base font-medium tracking-normal text-muted-foreground">em {idebAi.edicao}</span></p>
          ) : <p className="text-sm text-muted-foreground">Sem IDEB importado.</p>}
        </Painel>
        <Painel titulo="SAEB · 5º ano" descricao={ultSaeb ? `Proficiência média em ${ultSaeb} (escala SAEB)` : undefined}>
          {ultSaeb ? (
            <dl className="grid grid-cols-2 gap-4">
              <div><dt className="text-[0.6875rem] font-bold tracking-[0.12em] text-muted-foreground uppercase">Língua Portuguesa</dt><dd className="mt-1 text-[2rem] leading-none font-bold tracking-[-0.02em] tabular-nums">{fmt(Number(prof('lingua_portuguesa') ?? 0))}</dd></div>
              <div><dt className="text-[0.6875rem] font-bold tracking-[0.12em] text-muted-foreground uppercase">Matemática</dt><dd className="mt-1 text-[2rem] leading-none font-bold tracking-[-0.02em] tabular-nums">{fmt(Number(prof('matematica') ?? 0))}</dd></div>
            </dl>
          ) : <p className="text-sm text-muted-foreground">Sem SAEB importado.</p>}
        </Painel>
      </div>
      <MetasDasEscolas />
    </>
  )
}

// Metas que a gestão e a coordenação definiram para as escolas no ano, com o último lançamento de cada escola
function MetasDasEscolas() {
  const m = useMunicipio().data?.id
  const total = useEscolas().data?.length ?? 0
  const [ano] = useState(() => new Date().getFullYear())
  const q = useQuery({
    queryKey: ['metas-escolas', m, ano],
    enabled: !!m,
    queryFn: async () => {
      const ind = await supabase.from('indicadores').select('*').eq('municipio_id', m!).eq('ano_letivo', ano).order('criado_em')
      if (ind.error) throw ind.error
      const ids = ind.data.map((i) => i.id)
      const lanc = ids.length ? await supabase.from('lancamentos').select('indicador_id, escola_id, periodo, valor').in('indicador_id', ids) : { data: [], error: null }
      if (lanc.error) throw lanc.error
      return { indicadores: ind.data, lancamentos: lanc.data }
    },
  })
  const indicadores = q.data?.indicadores ?? []
  return (
    <>
      <Secao titulo={`Metas das escolas · ${ano}`} />
      {q.isLoading ? <Skeleton className="h-40 rounded-[24px]" /> : !indicadores.length ? (
        <Vazio titulo="Nenhuma meta definida para as escolas">
          Defina metas como leitura fluente ou frequência, e cada escola lança o resultado por período.
          <span className="mt-4 block"><Button asChild><Link to="/anos-iniciais/metas"><Target /> Definir a primeira meta</Link></Button></span>
        </Vazio>
      ) : (
        <ul className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {indicadores.map((i) => {
            // último período lançado de cada escola
            const ultimo = new Map<string, { periodo: number; valor: number }>()
            for (const l of q.data!.lancamentos.filter((x) => x.indicador_id === i.id)) {
              const atual = ultimo.get(l.escola_id)
              if (!atual || l.periodo > atual.periodo) ultimo.set(l.escola_id, { periodo: l.periodo, valor: Number(l.valor) })
            }
            const valores = [...ultimo.values()].map((v) => v.valor)
            const media = valores.length ? valores.reduce((a, b) => a + b, 0) / valores.length : undefined
            const batem = valores.filter((v) => v >= Number(i.valor_meta)).length
            return (
              <li key={i.id}>
                <Link to="/anos-iniciais/metas" className="cartao block h-full p-5 transition-shadow hover:shadow-md">
                  <p className="text-[0.6875rem] font-bold tracking-[0.12em] text-muted-foreground uppercase">{NOME_SEGMENTO[i.segmento]} · {nomeAno(i.ano_escolar)}</p>
                  <p className="mt-1.5 font-bold leading-snug">{i.titulo}</p>
                  <div className="mt-4 flex items-end justify-between gap-3">
                    <div>
                      <p className="text-xs text-muted-foreground">Média das escolas</p>
                      <p className="text-[1.75rem] leading-none font-bold tabular-nums" style={{ color: media !== undefined ? corValor(media, Number(i.valor_meta)) : undefined }}>{media !== undefined ? unid(media, i.unidade) : '—'}</p>
                    </div>
                    <p className="text-right text-xs text-muted-foreground">meta<br /><b className="text-base text-foreground tabular-nums">{unid(Number(i.valor_meta), i.unidade)}</b></p>
                  </div>
                  <div className="mt-4 h-1.5 overflow-hidden rounded-full bg-muted" aria-hidden>
                    <div className="h-full rounded-full bg-[#30a46c]" style={{ width: `${total ? (batem / total) * 100 : 0}%` }} />
                  </div>
                  <p className="mt-2 flex items-center justify-between text-xs text-muted-foreground">
                    <span><b className="text-foreground">{batem}</b> na meta · {ultimo.size} de {total} escolas lançaram</span>
                    <ArrowRight className="size-3.5" />
                  </p>
                </Link>
              </li>
            )
          })}
        </ul>
      )}
    </>
  )
}
