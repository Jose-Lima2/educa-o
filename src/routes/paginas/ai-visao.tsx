import { AlertTriangle, ArrowRight, CalendarPlus, ListChecks, Megaphone, NotebookPen, TrendingDown } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { Link } from 'react-router'
import { TIPOS, useEventos, type Tipo } from '@/components/carta/agenda'
import { edicaoPadrao } from '@/components/carta/acompanhamento'
import { BarraNiveis } from '@/components/carta/barra-niveis'
import { CabecalhoPagina } from '@/components/carta/cabecalho'
import { Entrada } from '@/components/carta/entrada'
import { fmt } from '@/components/carta/escala'
import { Painel } from '@/components/carta/painel'
import { Button } from '@/components/ui/button'
import { useComunicados, useTarefas } from '@/lib/comunicacao'
import { edicoes, NIVEIS, rotuloEdicao, somar, useResultadosEscola, useResultadosRede, vetor } from '@/lib/dados'
import { useMeuNome, useSessao } from '@/lib/sessao'
import { BlocoIca, useIca } from './ica'

const rotulo = 'text-[0.6875rem] font-bold tracking-[0.12em] text-muted-foreground uppercase'
const pct = (n: number[], i: number[]) => (i.reduce((a, k) => a + n[k]!, 0) / (n.reduce((a, b) => a + b, 0) || 1)) * 100

function VerMais({ para, children }: { para: string; children: string }) {
  return (
    <Link to={para} className="inline-flex items-center gap-1 text-sm font-medium text-primary underline-offset-4 hover:underline">
      {children} <ArrowRight className="size-3.5" />
    </Link>
  )
}

// Coordenação do 1º ao 5º: alfabetização, agenda e encaminhamentos numa tela
export default function VisaoAnosIniciais() {
  const { sessao } = useSessao()
  const meuNome = useMeuNome(sessao?.user.id)
  const [hoje] = useState(() => { const d = new Date(); d.setHours(0, 0, 0, 0); return d })
  const hojeIso = hoje.toISOString().slice(0, 10)
  const ica = useIca()
  const sea = useResultadosEscola('SEA', { ano: 2, componente: 'escrita' })
  const ultSea = edicaoPadrao(edicoes(sea.data), (e) => (sea.data ?? []).filter((x) => x.edicao === e).length)
  const daSea = (sea.data ?? []).filter((x) => x.edicao === ultSea)
  const escrita = somar(daSea.map((x) => vetor(x.distribuicao_niveis, NIVEIS.escrita)), 4)
  const flu = useResultadosRede('FLUENCIA')
  const ultFlu = flu.data?.at(-1)
  const fluencia = ultFlu ? vetor(ultFlu.distribuicao_niveis, NIVEIS.fluencia) : []
  const eventos = useEventos(hoje, new Date(hoje.getTime() + 90 * 864e5), 'anos_iniciais', false)
  const tarefas = useTarefas().data ?? []
  const comunicados = useComunicados().data ?? []

  const atrasadas = tarefas.filter((t) => t.status !== 'feito' && t.prazo && t.prazo < hojeIso).length
  const abertas = tarefas.filter((t) => t.status !== 'feito').length
  const naoLidos = comunicados.filter((c) => c.criado_por !== sessao?.user.id && !c.leituras.some((l) => l.user_id === sessao?.user.id)).length
  // Escolas com menos estudantes alfabéticos na última sondagem
  const apoio = daSea.filter((x) => x.valor !== null).sort((a, b) => Number(a.valor) - Number(b.valor)).slice(0, 5)

  const alertas: { icone: ReactNode; texto: ReactNode; para: string }[] = []
  if (ica.resultado !== undefined && ica.meta !== undefined && ica.resultado < ica.meta)
    alertas.push({ icone: <TrendingDown />, texto: <>ICA {ica.anoAtual} de <b>{fmt(ica.resultado)}%</b>, abaixo da meta de {fmt(ica.meta)}%</>, para: '/anos-iniciais/alfabetizacao/ica' })
  if (atrasadas)
    alertas.push({ icone: <ListChecks />, texto: <><b>{atrasadas}</b> {atrasadas > 1 ? 'tarefas atrasadas' : 'tarefa atrasada'} no plano de ação</>, para: '/anos-iniciais/plano' })
  if (naoLidos)
    alertas.push({ icone: <Megaphone />, texto: <><b>{naoLidos}</b> {naoLidos > 1 ? 'comunicados esperam' : 'comunicado espera'} sua leitura</>, para: '/anos-iniciais/comunicados' })
  if (sea.data && !ultSea)
    alertas.push({ icone: <NotebookPen />, texto: <>Nenhuma sondagem de escrita registrada para o 2º ano</>, para: '/anos-iniciais/alfabetizacao/sondagem' })

  const hora = new Date().getHours()
  const saudacao = `${hora < 12 ? 'Bom dia' : hora < 18 ? 'Boa tarde' : 'Boa noite'}${meuNome ? `, ${meuNome.split(' ')[0]}` : ''}`

  return (
    <>
      <CabecalhoPagina
        titulo={saudacao}
        descricao="Anos iniciais: alfabetização no 1º e 2º ano e desempenho do 1º ao 5º, escola a escola."
        filtros={<>
          <Button asChild variant="outline" className="h-10 px-5"><Link to="/anos-iniciais/plano"><ListChecks /> Plano de ação</Link></Button>
          <Button asChild className="h-10 px-5"><Link to="/anos-iniciais/agenda"><CalendarPlus /> Agendar</Link></Button>
        </>}
      />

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
        <dl className="cartao mb-5 grid grid-cols-2 overflow-hidden lg:grid-cols-4 [&>div]:px-5 [&>div]:py-4 sm:[&>div]:px-6 [&>div:nth-child(odd)]:border-r [&>div:nth-child(-n+2)]:border-b lg:[&>div]:border-b-0 lg:[&>div:not(:last-child)]:border-r">
          <div>
            <dt className={rotulo}>ICA {ica.anoAtual || ''}</dt>
            <dd className="mt-1.5 text-2xl font-bold tabular-nums">{ica.resultado !== undefined ? `${fmt(ica.resultado)}%` : '—'}</dd>
            <p className="mt-0.5 text-xs text-muted-foreground">{ica.meta !== undefined ? `meta ${fmt(ica.meta)}%` : 'sem meta'}</p>
          </div>
          <div>
            <dt className={rotulo}>Escrita alfabética</dt>
            <dd className="mt-1.5 text-2xl font-bold tabular-nums">{ultSea ? `${fmt(pct(escrita, [3]))}%` : '—'}</dd>
            <p className="mt-0.5 text-xs text-muted-foreground">{ultSea ? `2º ano · ${rotuloEdicao(ultSea)}` : 'sem sondagem'}</p>
          </div>
          <div>
            <dt className={rotulo}>Leitores fluentes</dt>
            <dd className="mt-1.5 text-2xl font-bold tabular-nums">{ultFlu ? `${fmt(pct(fluencia, [4, 5]))}%` : '—'}</dd>
            <p className="mt-0.5 text-xs text-muted-foreground">{ultFlu ? `iniciantes + fluentes · ${rotuloEdicao(ultFlu.edicao)}` : 'sem avaliação'}</p>
          </div>
          <div>
            <dt className={rotulo}>Tarefas em aberto</dt>
            <dd className="mt-1.5 text-2xl font-bold tabular-nums">{abertas}</dd>
            <p className={`mt-0.5 text-xs ${atrasadas ? 'font-semibold text-[var(--h-2)]' : 'text-muted-foreground'}`}>{atrasadas ? `${atrasadas} atrasada${atrasadas > 1 ? 's' : ''}` : 'nenhuma atrasada'}</p>
          </div>
        </dl>
      </Entrada>

      <BlocoIca limiteRanking={6} />

      <div className="mt-5 grid grid-cols-1 items-start gap-5 lg:grid-cols-3">
        <Painel titulo="Escrita · 2º ano" descricao={ultSea ? `Sondagem de ${rotuloEdicao(ultSea)}` : 'Sem sondagem'} acoes={<VerMais para="/anos-iniciais/alfabetizacao/sondagem">Sondagem</VerMais>}>
          {ultSea && <BarraNiveis niveis={NIVEIS.escrita} valores={escrita} />}
        </Painel>
        <Painel titulo="Fluência leitora · 2º ano" descricao={ultFlu ? rotuloEdicao(ultFlu.edicao) : 'Sem avaliação'} acoes={<VerMais para="/anos-iniciais/alfabetizacao/fluencia">Fluência</VerMais>}>
          {ultFlu && <BarraNiveis niveis={NIVEIS.fluencia} valores={fluencia} />}
        </Painel>
        <Painel titulo="Próximos compromissos" acoes={<VerMais para="/anos-iniciais/agenda">Agenda</VerMais>}>
          <ul className="divide-y">
            {(eventos.data ?? []).slice(0, 4).map((e) => {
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
        {apoio.length > 0 && (
          <Painel className="lg:col-span-3" titulo="Escolas para acompanhar de perto" descricao={`Menos estudantes com escrita alfabética no 2º ano · ${rotuloEdicao(ultSea!)}`} acoes={<VerMais para="/anos-iniciais/plano">Criar encaminhamento</VerMais>}>
            <ol className="grid grid-cols-1 gap-x-8 sm:grid-cols-2 lg:grid-cols-5">
              {apoio.map((x, i) => (
                <li key={x.escola.id} className="flex items-baseline gap-3 border-b py-2.5 lg:block lg:border-b-0">
                  <span className="text-xs font-semibold text-muted-foreground tabular-nums">{i + 1}º</span>
                  <p className="min-w-0 flex-1 text-sm font-medium lg:mt-1 lg:line-clamp-2">{x.escola.nome}</p>
                  <p className="text-lg font-bold text-[color-mix(in_srgb,var(--h-2),black_25%)] tabular-nums lg:mt-1">{fmt(Number(x.valor))}%</p>
                </li>
              ))}
            </ol>
          </Painel>
        )}
      </div>
    </>
  )
}
