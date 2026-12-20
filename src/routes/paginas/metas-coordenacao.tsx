import { useQuery } from '@tanstack/react-query'
import { motion, useReducedMotion } from 'motion/react'
import { MessageCircle, PenLine, Plus } from 'lucide-react'
import { useState } from 'react'
import { CabecalhoPagina } from '@/components/carta/cabecalho'
import { Seletor } from '@/components/carta/campo'
import { fmt } from '@/components/carta/escala'
import {
  IndicadorDialog, LancamentosSheet, PERIODOS, corValor, nomeAno, unid, type Indicador,
} from '@/components/carta/metas'
import { faixaKpi, Kpi } from '@/components/carta/acompanhamento'
import { Painel, Vazio } from '@/components/carta/painel'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { useContatos, whatsapp } from '@/lib/comunicacao'
import { podeGerir } from '@/lib/permissoes'
import { useSessao } from '@/lib/sessao'
import { supabase, type Segmento } from '@/lib/supabase'

const ANO_ATUAL = new Date().getFullYear()

export default function MetasCoordenacao({ segmento = null }: { segmento?: Segmento | null }) {
  const { claims } = useSessao()
  const reduzir = useReducedMotion()
  const [ano, setAno] = useState(ANO_ATUAL)
  const [form, setForm] = useState<{ ind: Indicador | null } | null>(null)
  const [aberto, setAberto] = useState<Indicador | null>(null)
  const [todasPendentes, setTodasPendentes] = useState(false)
  const ehDiretor = claims?.papel === 'diretor'
  const podeCriar = podeGerir(claims, segmento) || (claims?.papel === 'gerente' && !!claims.municipioId)

  const indicadores = useQuery({
    queryKey: ['indicadores', ano, segmento],
    queryFn: async () => {
      let q = supabase.from('indicadores').select('*').eq('ano_letivo', ano).order('criado_em')
      if (segmento) q = q.eq('segmento', segmento)
      const { data, error } = await q
      if (error) throw error
      return data
    },
  })
  const ids = indicadores.data?.map((i) => i.id) ?? []
  const lancamentos = useQuery({
    queryKey: ['lancamentos', ids],
    enabled: ids.length > 0,
    queryFn: async () => {
      const { data, error } = await supabase.from('lancamentos').select('*').in('indicador_id', ids)
      if (error) throw error
      return data
    },
  })
  const escolas = useQuery({
    queryKey: ['escolas'],
    queryFn: async () => {
      const { data, error } = await supabase.from('escolas').select('id, nome, codigo_inep, segmentos').eq('ativa', true).order('nome')
      if (error) throw error
      return data
    },
  })
  const escolasDo = (s: Segmento) => (escolas.data ?? []).filter((e) => e.segmentos.includes(s))
  const lanc = lancamentos.data ?? []
  const contatos = useContatos().data ?? []

  // Resumo por meta: média por período, último período lançado, escolas abaixo e as que faltam lançar
  const resumo = (indicadores.data ?? []).map((ind) => {
    const periodos = PERIODOS[ind.periodicidade]!
    const doInd = lanc.filter((l) => l.indicador_id === ind.id)
    const ultimo = Math.max(0, ...doInd.map((l) => l.periodo))
    const noUltimo = doInd.filter((l) => l.periodo === ultimo)
    const media = noUltimo.length ? noUltimo.reduce((a, l) => a + l.valor, 0) / noUltimo.length : null
    const serie = periodos.map((_, k) => { const p = doInd.filter((l) => l.periodo === k + 1); return p.length ? p.reduce((a, l) => a + l.valor, 0) / p.length : null })
    const lancaram = new Set(noUltimo.map((l) => l.escola_id))
    const faltam = ultimo ? escolasDo(ind.segmento).filter((e) => !lancaram.has(e.id)) : []
    const abaixo = noUltimo.filter((l) => l.valor < ind.valor_meta).length
    return { ind, periodos, doInd, ultimo, noUltimo, media, serie, faltam, abaixo }
  })
  const naMeta = resumo.filter((x) => x.media !== null && x.media >= x.ind.valor_meta).length
  // Pendências agrupadas por escola, para cobrar a direção de uma vez
  const pendentes = new Map<string, { nome: string; metas: string[] }>()
  for (const x of resumo) for (const e of x.faltam) {
    const p = pendentes.get(e.id) ?? { nome: e.nome, metas: [] }
    p.metas.push(`${x.ind.titulo} (${x.periodos[x.ultimo - 1]})`)
    pendentes.set(e.id, p)
  }
  const diretorDe = (id: string) => contatos.find((c) => c.papel === 'diretor' && c.escola_id === id)

  return (
    <>
      <CabecalhoPagina
        titulo="Metas e resultados"
        descricao={ehDiretor
          ? 'Metas definidas pela coordenação. Lance o resultado da sua escola em cada período.'
          : 'Defina o que a rede deve atingir. As escolas lançam os resultados e você acompanha aqui, período a período.'}
        filtros={
          <>
            <Seletor value={ano} onChange={(e) => setAno(Number(e.target.value))} aria-label="Ano letivo" className="w-28">
              {[ANO_ATUAL - 1, ANO_ATUAL, ANO_ATUAL + 1].map((a) => <option key={a} value={a}>{a}</option>)}
            </Seletor>
            {podeCriar && <Button onClick={() => setForm({ ind: null })}><Plus /> Nova meta</Button>}
          </>
        }
      />

      {!ehDiretor && resumo.length > 0 && (
        <dl className={faixaKpi}>
          <Kpi rotulo={`Metas ${ano}`} valor={resumo.length} nota={(() => { const n = new Set(resumo.map((x) => x.ind.ano_escolar)).size; return `${n} ${n > 1 ? 'anos escolares' : 'ano escolar'}` })()} />
          <Kpi rotulo="Na meta" valor={<>{naMeta}<span className="text-base text-muted-foreground">/{resumo.length}</span></>} nota="média das escolas no último período" />
          <Kpi rotulo="Resultados abaixo" valor={resumo.reduce((a, x) => a + x.abaixo, 0)} nota="lançamentos abaixo da meta" />
          <Kpi rotulo="Escolas pendentes" valor={<span className={pendentes.size ? 'text-[var(--h-2)]' : ''}>{pendentes.size}</span>} nota="sem lançar no último período" />
        </dl>
      )}

      {indicadores.isLoading ? (
        <div className="grid gap-4 md:grid-cols-2"><Skeleton className="h-44" /><Skeleton className="h-44" /></div>
      ) : !indicadores.data?.length ? (
        <Painel>
          <div className="pt-5">
            <Vazio titulo={`Nenhuma meta para ${ano}`}>
              {podeCriar ? 'Crie a primeira meta: o que precisa ser atingido, em que unidade e com que frequência as escolas informam.' : 'Quando a coordenação definir as metas do ano, elas aparecem aqui para a sua escola preencher.'}
            </Vazio>
          </div>
        </Painel>
      ) : (
        <ul className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          {resumo.map(({ ind, periodos, doInd, ultimo, noUltimo, media, serie, abaixo }, i) => {
            const total = escolasDo(ind.segmento).length
            const pct = media === null ? 0 : Math.min(100, (media / (ind.valor_meta || 1)) * 100)
            const cor = media === null ? 'var(--muted-foreground)' : corValor(media, ind.valor_meta)
            return (
              <motion.li
                key={ind.id}
                initial={reduzir ? false : { opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.25, delay: i * 0.04, ease: [0.16, 1, 0.3, 1] }}
                className="cartao flex flex-col p-5"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <h2 className="font-semibold tracking-tight text-balance">{ind.titulo}</h2>
                    <p className="mt-0.5 text-sm text-muted-foreground">{nomeAno(ind.ano_escolar)} · lançamento {ind.periodicidade}</p>
                  </div>
                  {podeGerir(claims, ind.segmento) && (
                    <Button variant="ghost" size="icon" aria-label={`Editar meta ${ind.titulo}`} onClick={() => setForm({ ind })}><PenLine /></Button>
                  )}
                </div>
                <div className="mt-5 flex items-end justify-between gap-4">
                  <div>
                    <p className="text-xs text-muted-foreground">{media === null ? 'Sem lançamentos' : `${ehDiretor ? 'Sua escola' : 'Média das escolas'} · ${periodos[ultimo - 1]}`}</p>
                    <p className="text-3xl font-semibold tracking-tight tabular-nums">{media === null ? '—' : unid(media, ind.unidade)}</p>
                  </div>
                  <div className="text-right">
                    <p className="text-xs text-muted-foreground">Meta</p>
                    <p className="text-lg font-semibold tabular-nums">{unid(ind.valor_meta, ind.unidade)}</p>
                  </div>
                </div>
                <div className="mt-3 h-2 overflow-hidden rounded-full bg-muted" role="img" aria-label={`${fmt(pct, 0)}% da meta`}>
                  <motion.div
                    className="h-full rounded-full"
                    style={{ background: cor }}
                    initial={reduzir ? false : { width: 0 }}
                    animate={{ width: `${pct}%` }}
                    transition={{ duration: 0.7, ease: [0.16, 1, 0.3, 1] }}
                  />
                </div>
                {periodos.length > 1 && (
                  <ol className="mt-4 flex items-end gap-1.5" aria-label="Média das escolas por período">
                    {serie.map((v, k) => (
                      <li key={k} className="flex min-w-0 flex-1 flex-col items-center gap-1" title={v === null ? `${periodos[k]}: sem lançamentos` : `${periodos[k]}: ${unid(v, ind.unidade)}`}>
                        <span className="flex h-10 w-full items-end overflow-hidden rounded-md bg-muted">
                          {v !== null && <span className="w-full rounded-md" style={{ height: `${Math.max(8, Math.min(100, (v / (ind.valor_meta || 1)) * 100))}%`, background: corValor(v, ind.valor_meta) }} />}
                        </span>
                        <span className="truncate text-[0.625rem] text-muted-foreground">{periodos[k]}</span>
                      </li>
                    ))}
                  </ol>
                )}
                <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t pt-3">
                  <p className="text-sm text-muted-foreground">
                    {ehDiretor
                      ? `${doInd.length} de ${periodos.length} períodos lançados`
                      : <>{noUltimo.length} de {total} escolas lançaram{ultimo ? ` no ${periodos[ultimo - 1]}` : ''}{abaixo > 0 && <> · <b className="text-[color-mix(in_srgb,var(--h-2),black_25%)]">{abaixo} abaixo</b></>}</>}
                  </p>
                  <Button variant={ehDiretor ? 'default' : 'outline'} size="sm" onClick={() => setAberto(ind)}>
                    {ehDiretor ? 'Lançar resultados' : 'Ver e lançar por escola'}
                  </Button>
                </div>
              </motion.li>
            )
          })}
        </ul>
      )}

      {!ehDiretor && pendentes.size > 0 && (
        <Painel className="mt-5" titulo="Quem ainda não lançou" descricao="Escolas sem resultado no último período de cada meta. Cobre a direção pelo WhatsApp.">
          <ul className="-my-2 divide-y">
            {[...pendentes].slice(0, todasPendentes ? undefined : 6).map(([id, p]) => {
              const d = diretorDe(id)
              const texto = `Olá${d?.nome ? `, ${d.nome.split(' ')[0]}` : ''}! Falta lançar no sistema os resultados da ${p.nome}: ${p.metas.join('; ')}.`
              return (
                <li key={id} className="flex flex-wrap items-center gap-x-4 gap-y-2 py-3">
                  <div className="min-w-0 flex-1 basis-64">
                    <p className="font-medium">{p.nome}</p>
                    <p className="text-sm text-muted-foreground">{p.metas.join(' · ')}</p>
                  </div>
                  {d?.telefone
                    ? <Button asChild variant="outline" size="sm"><a href={whatsapp(d.telefone, texto)} target="_blank" rel="noreferrer"><MessageCircle /> Cobrar {d.nome?.split(' ')[0] ?? 'direção'}</a></Button>
                    : <span className="text-xs text-muted-foreground">{d ? 'Diretor(a) sem telefone' : 'Sem diretor(a) com acesso'}</span>}
                </li>
              )
            })}
          </ul>
          {pendentes.size > 6 && (
            <Button variant="outline" size="sm" className="mt-4" onClick={() => setTodasPendentes(!todasPendentes)}>
              {todasPendentes ? 'Mostrar menos' : `Ver todas as ${pendentes.size} escolas`}
            </Button>
          )}
        </Painel>
      )}

      <LancamentosSheet indicador={aberto} escolas={aberto ? escolasDo(aberto.segmento) : []} lancamentos={lanc} onFechar={() => setAberto(null)} />
      {form && <IndicadorDialog key={form.ind?.id ?? 'nova'} aberto onFechar={() => setForm(null)} indicador={form.ind} segmentoPagina={segmento} ano={ano} />}
    </>
  )
}
