import { useQueryClient } from '@tanstack/react-query'
import { AlertTriangle, ArrowRight, CalendarPlus, Crosshair, ListChecks, Megaphone, SearchCheck, Sparkles } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { Link } from 'react-router'
import { faixaKpi, Kpi } from '@/components/carta/acompanhamento'
import { TIPOS, useEventos, type Tipo } from '@/components/carta/agenda'
import { CabecalhoPagina } from '@/components/carta/cabecalho'
import { ErroForm, Seletor } from '@/components/carta/campo'
import { Entrada } from '@/components/carta/entrada'
import { fmt, fmtInt } from '@/components/carta/escala'
import { EvolucaoAf } from '@/components/carta/evolucao-af'
import { LegendaFaixas, Prioridades } from '@/components/carta/habilidades'
import { Painel, Vazio } from '@/components/carta/painel'
import { Button } from '@/components/ui/button'
import {
  ANOS_AF, chaveEdicao, COMPONENTES_AF, edicoesAf, evolucaoAf, faixaAf, INDICADORES_SUGERIDOS, mapaHabilidades, nomeEdicao, resumoIndicador, valorInd,
  useEscolasAf, useFichas, useHabilidades, useIndicadoresAf,
} from '@/lib/anos-finais'
import { alerta, ultimaFrequencia, useAlunos, useCasos, useConfig, useFrequencias } from '@/lib/alunos'
import { useComunicados, useTarefas } from '@/lib/comunicacao'
import { mensagemErro } from '@/lib/erros'
import { podeGerir } from '@/lib/permissoes'
import { useMeuNome, useSessao } from '@/lib/sessao'
import { supabase } from '@/lib/supabase'

function VerMais({ para, children }: { para: string; children: string }) {
  return (
    <Link to={para} className="inline-flex items-center gap-1 text-sm font-medium text-primary underline-offset-4 hover:underline">
      {children} <ArrowRight className="size-3.5" />
    </Link>
  )
}

// Coordenação do 6º ao 9º: indicadores da rede, aprendizagem por habilidade e pendências
export default function VisaoAnosFinais() {
  const { sessao, claims } = useSessao()
  const meuNome = useMeuNome(sessao?.user.id)
  const qc = useQueryClient()
  const [hoje] = useState(() => { const d = new Date(); d.setHours(0, 0, 0, 0); return d })
  const hojeIso = hoje.toISOString().slice(0, 10)
  const [escola, setEscola] = useState('')
  const [ano, setAno] = useState(0)
  const [erro, setErro] = useState<string | null>(null)
  const escolas = useEscolasAf()
  const fichas = useFichas()
  const hab = useHabilidades()
  const ind = useIndicadoresAf()
  const eventos = useEventos(hoje, new Date(hoje.getTime() + 90 * 864e5), 'anos_finais', false)
  const tarefas = (useTarefas().data ?? []).filter((t) => !t.segmento || t.segmento === 'anos_finais')
  const comunicados = useComunicados().data ?? []
  const gere = podeGerir(claims, 'anos_finais')
  // Busca ativa: alunos em alerta sem caso aberto
  const alunosAf = useAlunos().data ?? []
  const freqUlt = ultimaFrequencia(useFrequencias().data ?? [])
  const cfg = useConfig().data
  const casosAf = useCasos().data ?? []
  const comCaso = new Set(casosAf.filter((c) => c.status === 'aberto' || c.status === 'em_acompanhamento').map((c) => c.aluno_id))
  const retornoDe = new Map(casosAf.filter((c) => c.status === 'retornou' && c.retorno_em).map((c) => [c.aluno_id, c.retorno_em!]))
  const semCaso = cfg ? alunosAf.filter((a) => (!escola || a.escola_id === escola) && !comCaso.has(a.id) && alerta(freqUlt.get(a.id), cfg) && (!retornoDe.has(a.id) || freqUlt.get(a.id)!.atualizado_em.slice(0, 10) > retornoDe.get(a.id)!)).length : 0

  const nEscolas = escolas.data?.length ?? 0
  const alunos = (fichas.data ?? []).filter((f) => !escola || f.escola_id === escola).reduce((a, f) => a + (f.alunos ?? 0), 0)
  const linhas = (hab.data ?? []).filter((r) => (!escola || r.escola_id === escola) && (!ano || r.ano_escolar === ano))
  const ultima = edicoesAf(linhas).at(-1)
  const daUltima = linhas.filter((r) => ultima && chaveEdicao(r) === ultima.chave)
  const mapaLp = mapaHabilidades(daUltima.filter((r) => r.componente === 'lingua_portuguesa'))
  const mapaMt = mapaHabilidades(daUltima.filter((r) => r.componente === 'matematica'))
  const todas = [...mapaLp.map((h) => ({ ...h, habilidade: `LP ${h.habilidade}` })), ...mapaMt.map((h) => ({ ...h, habilidade: `MT ${h.habilidade}` }))]
  const criticas = todas.filter((h) => faixaAf(h.percentual).nome === 'Crítico').length
  const evolucao = evolucaoAf(linhas)

  const atrasadas = tarefas.filter((t) => t.status !== 'feito' && t.prazo && t.prazo < hojeIso).length
  const abertas = tarefas.filter((t) => t.status !== 'feito').length
  const naoLidos = comunicados.filter((c) => c.criado_por !== sessao?.user.id && !c.leituras.some((l) => l.user_id === sessao?.user.id)).length
  const indicadores = ind.data?.indicadores ?? []
  const lanc = ind.data?.lancamentos ?? []

  const alertas: { icone: ReactNode; texto: ReactNode; para: string }[] = []
  if (semCaso) alertas.push({ icone: <SearchCheck />, texto: <><b>{semCaso}</b> {semCaso > 1 ? 'alunos em alerta de infrequência' : 'aluno em alerta de infrequência'} sem caso de busca ativa</>, para: '/anos-finais/busca-ativa' })
  if (criticas) alertas.push({ icone: <Crosshair />, texto: <><b>{criticas}</b> {criticas > 1 ? 'habilidades em nível crítico' : 'habilidade em nível crítico'} na última avaliação</>, para: '/anos-finais/saeb' })
  if (atrasadas) alertas.push({ icone: <ListChecks />, texto: <><b>{atrasadas}</b> {atrasadas > 1 ? 'tarefas atrasadas' : 'tarefa atrasada'} no plano de ação</>, para: '/anos-finais/plano' })
  if (naoLidos) alertas.push({ icone: <Megaphone />, texto: <><b>{naoLidos}</b> {naoLidos > 1 ? 'comunicados esperam' : 'comunicado espera'} sua leitura</>, para: '/anos-finais/comunicados' })

  async function criarSugeridos() {
    const { error } = await supabase.from('indicadores').insert(INDICADORES_SUGERIDOS.map((s) => ({
      ...s, municipio_id: claims!.municipioId!, segmento: 'anos_finais' as const, ano_letivo: new Date().getFullYear(), periodicidade: 'bimestral',
    })))
    if (error) return setErro(mensagemErro(error))
    await qc.invalidateQueries({ queryKey: ['indicadores-af'] })
    await qc.invalidateQueries({ queryKey: ['indicadores'] })
  }

  const hora = new Date().getHours()
  const saudacao = `${hora < 12 ? 'Bom dia' : hora < 18 ? 'Boa tarde' : 'Boa noite'}${meuNome ? `, ${meuNome.split(' ')[0]}` : ''}`

  return (
    <>
      <CabecalhoPagina
        titulo={saudacao}
        descricao="Anos finais: indicadores da rede, aprendizagem por habilidade e o caminho até o SAEB 2027."
        filtros={<>
          <Button asChild variant="outline" className="h-10 px-5"><Link to="/anos-finais/saeb"><Crosshair /> IDEB e SAEB</Link></Button>
          <Button asChild className="h-10 px-5"><Link to="/anos-finais/agenda"><CalendarPlus /> Agendar</Link></Button>
        </>}
      />

      <div className="mb-5 grid grid-cols-2 gap-3 sm:max-w-lg">
        <Seletor aria-label="Escola" value={escola} onChange={(e) => setEscola(e.target.value)}>
          <option value="">Todas as escolas</option>
          {(escolas.data ?? []).map((e) => <option key={e.id} value={e.id}>{e.nome}</option>)}
        </Seletor>
        <Seletor aria-label="Ano escolar" value={ano} onChange={(e) => setAno(+e.target.value)}>
          <option value={0}>6º ao 9º ano</option>
          {ANOS_AF.map((a) => <option key={a} value={a}>{a}º ano</option>)}
        </Seletor>
      </div>

      {alertas.length > 0 && (
        <Entrada className="cartao mb-5 overflow-hidden">
          <p className="flex items-center gap-2.5 border-b px-5 py-3 text-sm font-semibold">
            <span className="grid size-7 place-items-center rounded-full bg-[#1d1d1f] text-white"><AlertTriangle className="size-3.5" /></span>
            Pede sua atenção
          </p>
          <ul className="divide-y">
            {alertas.map((a, i) => (
              <li key={i}>
                <Link to={a.para} className="flex items-center gap-3 px-5 py-3 text-sm transition-colors hover:bg-muted [&_svg]:size-4 [&>svg:first-child]:text-muted-foreground">
                  {a.icone}<span className="min-w-0 flex-1">{a.texto}</span><ArrowRight className="text-muted-foreground" />
                </Link>
              </li>
            ))}
          </ul>
        </Entrada>
      )}

      <Entrada ordem={1}>
        <dl className={faixaKpi}>
          <Kpi rotulo="Escolas" valor={escola ? 1 : nEscolas} nota="atendem o 6º ao 9º" />
          <Kpi rotulo="Alunos matriculados" valor={alunos ? fmtInt(alunos) : '—'} nota={alunos ? 'pela ficha das escolas' : 'preencha a ficha das escolas'} />
          <Kpi rotulo="Acerto · última avaliação" valor={todas.length ? `${fmt(todas.reduce((a, h) => a + h.percentual, 0) / todas.length, 0)}%` : '—'} nota={ultima ? nomeEdicao(ultima) : 'sem lançamento'} />
          <Kpi rotulo="Tarefas em aberto" valor={abertas} nota={atrasadas ? `${atrasadas} atrasada${atrasadas > 1 ? 's' : ''}` : 'nenhuma atrasada'} />
        </dl>
      </Entrada>

      <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-3">
        <Painel className="lg:col-span-3" titulo="Painel de gestão pedagógica" descricao={escola ? 'Último período lançado pela escola' : 'Último período lançado · média das escolas (números somados)'} acoes={<VerMais para="/anos-finais/metas">Indicadores e metas</VerMais>}>
          {indicadores.length ? (
            <ul className="grid grid-cols-1 gap-x-8 sm:grid-cols-2 lg:grid-cols-3">
              {indicadores.map((i) => {
                const r = resumoIndicador(i, lanc, escola || undefined)
                const ok = r.valor === undefined ? undefined : r.menorMelhor ? r.valor <= Number(i.valor_meta) : r.valor >= Number(i.valor_meta)
                return (
                  <li key={i.id} className="flex items-baseline gap-3 border-b py-3">
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-medium">{i.titulo}</p>
                      <p className="text-xs text-muted-foreground">meta {valorInd(Number(i.valor_meta), i.unidade)}{r.periodo ? ` · ${r.periodo}` : ''}{!escola && r.escolas ? ` · ${r.escolas}/${nEscolas} escolas` : ''}</p>
                    </div>
                    <p className={`text-xl font-bold tabular-nums ${ok === false ? 'text-[color-mix(in_srgb,var(--h-2),black_25%)]' : ''}`}>
                      {r.valor === undefined ? '—' : valorInd(r.valor, i.unidade)}
                    </p>
                  </li>
                )
              })}
            </ul>
          ) : (
            <Vazio titulo="Nenhum indicador para este ano">
              Frequência, risco de abandono, participação familiar, ações realizadas e relatórios pendentes: as escolas lançam a cada bimestre e o painel calcula sozinho.
              {gere && <span className="mt-4 block"><Button onClick={criarSugeridos}><Sparkles /> Criar os 5 indicadores sugeridos</Button></span>}
              <ErroForm>{erro}</ErroForm>
            </Vazio>
          )}
        </Painel>

        <Painel className="lg:col-span-2" titulo="Evolução da aprendizagem" descricao={`Média de acerto por avaliação · ${ano ? `${ano}º ano` : '6º ao 9º'}`}>
          {evolucao.length ? <EvolucaoAf dados={evolucao} /> : <Vazio titulo="Sem avaliações lançadas">Lance os resultados por habilidade na Central IDEB e SAEB.</Vazio>}
        </Painel>
        <Painel titulo="Habilidades para priorizar" descricao={ultima ? nomeEdicao(ultima) : undefined} acoes={<VerMais para="/anos-finais/saeb">Mapa</VerMais>}>
          {todas.length ? <div className="grid gap-3"><LegendaFaixas itens={todas} /><Prioridades itens={todas} /></div> : <p className="text-sm text-muted-foreground">Sem lançamento.</p>}
        </Painel>

        <Painel className="lg:col-span-2" titulo="Escolas" acoes={<VerMais para="/anos-finais/escolas">Todas</VerMais>}>
          <ul className="grid grid-cols-1 gap-x-8 sm:grid-cols-2">
            {(escolas.data ?? []).map((e) => {
              const m = mapaHabilidades(daUltima.filter((r) => r.escola_id === e.id))
              const media = m.length ? m.reduce((a, h) => a + h.percentual, 0) / m.length : undefined
              return (
                <li key={e.id}>
                  <Link to={`/anos-finais/escolas/${e.id}`} className="flex items-center gap-3 border-b py-2.5 text-sm hover:text-primary">
                    <span className="min-w-0 flex-1 truncate font-medium">{e.nome}</span>
                    {media !== undefined && <span className="size-2 rounded-full" style={{ background: faixaAf(media).cor }} aria-hidden />}
                    <span className="w-12 text-right tabular-nums text-muted-foreground">{media !== undefined ? `${fmt(media, 0)}%` : '—'}</span>
                  </Link>
                </li>
              )
            })}
          </ul>
          <p className="mt-3 text-xs text-muted-foreground">Acerto médio na última avaliação ({Object.values(COMPONENTES_AF).join(' e ')}).</p>
        </Painel>
        <Painel titulo="Próximos compromissos" acoes={<VerMais para="/anos-finais/agenda">Agenda</VerMais>}>
          <ul className="divide-y">
            {(eventos.data ?? []).slice(0, 5).map((e) => {
              const d = new Date(e.inicio)
              return (
                <li key={e.id} className="flex items-center gap-3 py-2.5">
                  <div className="w-10 text-center">
                    <p className="text-lg leading-none font-semibold tabular-nums">{d.getDate()}</p>
                    <p className="text-[11px] text-muted-foreground uppercase">{d.toLocaleDateString('pt-BR', { month: 'short' }).replace('.', '')}</p>
                  </div>
                  <span className="h-8 w-1 rounded-full" style={{ background: TIPOS[e.tipo as Tipo].cor }} aria-hidden />
                  <p className="min-w-0 flex-1 truncate text-sm font-medium">{e.titulo}</p>
                </li>
              )
            })}
            {!eventos.isLoading && !eventos.data?.length && <li className="py-2 text-sm text-muted-foreground">Nada marcado para os próximos 90 dias.</li>}
          </ul>
        </Painel>
      </div>
    </>
  )
}
