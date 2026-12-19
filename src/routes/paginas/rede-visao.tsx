import { useQuery } from '@tanstack/react-query'
import { AlertTriangle, ArrowRight, CalendarDays, CalendarPlus, ListChecks, Medal, Megaphone, School, Target, TrendingDown, UserX, Users } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { Link } from 'react-router'
import { horario, TIPOS, useEventos, type Tipo } from '@/components/carta/agenda'
import { CabecalhoPagina } from '@/components/carta/cabecalho'
import { Entrada } from '@/components/carta/entrada'
import { fmt } from '@/components/carta/escala'
import { Numero } from '@/components/carta/numero'
import { Secao } from '@/components/carta/painel'
import { Button } from '@/components/ui/button'
import { useComunicados, useTarefas } from '@/lib/comunicacao'
import { useMunicipio, useResultadosRede } from '@/lib/dados'
import { useMeuNome, useSessao } from '@/lib/sessao'
import { supabase } from '@/lib/supabase'
import { BlocoIca, useEscolas2Ano, useIca } from './ica'

const NOME_SELO = { nenhum: 'Sem selo', bronze: 'Bronze', prata: 'Prata', ouro: 'Ouro' } as Record<string, string>
const COR_SELO = { bronze: '#b0703c', prata: '#8e8e93', ouro: '#d4a017' } as Record<string, string>
const rotulo = 'text-[0.6875rem] font-bold tracking-[0.12em] text-muted-foreground uppercase'

// Escolas e quem está cadastrado em cada uma (o RLS já limita ao município)
function useEquipe(m?: string) {
  return useQuery({
    queryKey: ['visao-equipe', m],
    enabled: !!m,
    queryFn: async () => {
      const [escolas, membros] = await Promise.all([
        supabase.from('escolas').select('id, nome').order('nome'),
        supabase.from('membros').select('papel, escola_id, segmento').neq('papel', 'dono'),
      ])
      if (escolas.error) throw escolas.error
      if (membros.error) throw membros.error
      return { escolas: escolas.data, membros: membros.data }
    },
  })
}

type Alerta = { icone: ReactNode; texto: ReactNode; para: string }

// Gerente de ensino / secretaria: o dia a dia da rede numa tela
export default function VisaoRede() {
  const m = useMunicipio().data
  const { sessao } = useSessao()
  const meuNome = useMeuNome(sessao?.user.id)
  const ica = useIca()
  const esc = useEscolas2Ano()
  const ideb = useResultadosRede('IDEB')
  const ideb9 = (ideb.data ?? []).filter((r) => r.ano_escolar === 9).at(-1)
  const ideb5 = (ideb.data ?? []).filter((r) => r.ano_escolar === 5).at(-1)
  const selo = useQuery({
    queryKey: ['selo', m?.id, 'ultimo'],
    enabled: !!m,
    queryFn: async () => (await supabase.from('selo_cnca').select('ano, nivel').eq('municipio_id', m!.id).order('ano', { ascending: false }).limit(1).maybeSingle()).data,
  })
  const equipe = useEquipe(m?.id)
  const [hoje] = useState(() => { const d = new Date(); d.setHours(0, 0, 0, 0); return d })
  const ate = new Date(hoje.getTime() + 15 * 864e5)
  const eventos = useEventos(hoje, ate, null, false)
  const tarefas = useTarefas().data ?? []
  const comunicados = useComunicados().data ?? []
  const hojeIso = hoje.toISOString().slice(0, 10)
  const atrasadas = tarefas.filter((t) => t.status !== 'feito' && t.prazo && t.prazo < hojeIso).length
  const abertas = tarefas.filter((t) => t.status !== 'feito').length

  const escolas = equipe.data?.escolas ?? []
  const membros = equipe.data?.membros ?? []
  const comDiretor = new Set(membros.filter((x) => x.papel === 'diretor').map((x) => x.escola_id))
  const semDiretor = escolas.filter((e) => !comDiretor.has(e.id))
  const coordenadores = membros.filter((x) => x.papel === 'coordenador').length
  const abaixo = [...esc.pontos].sort((a, b) => a.valor - b.valor).slice(0, 5)

  const alertas: Alerta[] = []
  if (ica.resultado !== undefined && ica.meta !== undefined && ica.resultado < ica.meta)
    alertas.push({ icone: <TrendingDown />, texto: <>ICA {ica.anoAtual} de <b>{fmt(ica.resultado)}%</b>, abaixo da meta de {fmt(ica.meta)}%</>, para: '/anos-iniciais/alfabetizacao/ica' })
  if (atrasadas)
    alertas.push({ icone: <ListChecks />, texto: <><b>{atrasadas}</b> {atrasadas > 1 ? 'tarefas do plano de ação atrasadas' : 'tarefa do plano de ação atrasada'}</>, para: '/rede/plano' })
  if (equipe.data && semDiretor.length)
    alertas.push({ icone: <UserX />, texto: <><b>{semDiretor.length}</b> {semDiretor.length > 1 ? 'escolas sem diretor(a) com acesso' : 'escola sem diretor(a) com acesso'}</>, para: '/rede/equipe' })
  if (equipe.data && !coordenadores)
    alertas.push({ icone: <Users />, texto: <>Nenhum coordenador(a) convidado ainda</>, para: '/rede/equipe' })
  if (eventos.data && !eventos.data.length)
    alertas.push({ icone: <CalendarDays />, texto: <>Nada agendado nas próximas duas semanas</>, para: '/rede/agenda' })

  const hora = new Date().getHours()
  const saudacao = `${hora < 12 ? 'Bom dia' : hora < 18 ? 'Boa tarde' : 'Boa noite'}${meuNome ? `, ${meuNome.split(' ')[0]}` : ''}`
  const progresso = ica.resultado !== undefined && ica.meta ? Math.min(100, (ica.resultado / ica.meta) * 100) : 0
  const dif = ica.resultado !== undefined && ica.meta !== undefined ? ica.resultado - ica.meta : undefined

  return (
    <>
      <CabecalhoPagina
        titulo={saudacao}
        descricao={`Como está a rede de ${m?.nome ?? 'seu município'} hoje: alfabetização, agenda e equipe.`}
        filtros={<>
          <Button asChild variant="outline" className="h-10 px-5"><Link to="/rede/metas"><Target /> Metas</Link></Button>
          <Button asChild className="h-10 px-5"><Link to="/rede/agenda"><CalendarPlus /> Agendar reunião</Link></Button>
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

      <Entrada ordem={1} className="grid grid-cols-1 gap-5 xl:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
        {/* Destaque: alfabetização, o principal compromisso da rede */}
        <section className="relative isolate overflow-hidden rounded-[24px] bg-[linear-gradient(135deg,#0a84ff,#0066cc_55%,#0052a3)] p-6 text-white sm:p-7">
          <span aria-hidden className="absolute -top-24 -right-20 -z-10 size-80 rounded-full bg-white/[0.07]" />
          <span aria-hidden className="absolute -right-6 -bottom-32 -z-10 size-72 rounded-full bg-white/[0.05]" />
          <span className="inline-flex items-center gap-2 rounded-full bg-white/15 px-3 py-1 text-xs font-semibold ring-1 ring-white/20">
            <span className="size-1.5 rounded-full bg-white" />Indicador Criança Alfabetizada {ica.anoAtual || ''}
          </span>
          <p className="mt-6 text-[0.6875rem] font-bold tracking-[0.14em] text-white/75 uppercase">Crianças alfabetizadas no 2º ano</p>
          <p className="mt-1 text-[clamp(2.5rem,1.6rem+3vw,4rem)] leading-none font-bold tracking-[-0.035em] tabular-nums">
            {ica.resultado !== undefined ? <><Numero valor={ica.resultado} casas={1} />%</> : '—'}
          </p>
          <p className="mt-3 text-sm text-white/75">
            {dif === undefined ? 'Ainda não há resultado do ICA importado.' : dif >= 0 ? `Meta do ano batida: ${fmt(dif)} pontos acima de ${fmt(ica.meta!)}%` : `Faltam ${fmt(-dif)} pontos para a meta de ${fmt(ica.meta!)}%`}
          </p>
          {ica.meta !== undefined && (
            <div className="mt-4 h-1.5 overflow-hidden rounded-full bg-white/20" aria-hidden>
              <div className="h-full rounded-full bg-white" style={{ width: `${Math.max(1.5, progresso)}%` }} />
            </div>
          )}
          <dl className="mt-6 grid grid-cols-3 gap-4 border-t border-white/20 pt-5">
            <div><dt className="text-[0.625rem] font-bold tracking-[0.12em] text-white/70 uppercase">Meta {ica.anoFinal ?? ''}</dt><dd className="mt-1 text-xl font-bold tabular-nums sm:text-2xl">{ica.metaFinal !== undefined ? `${fmt(ica.metaFinal)}%` : '—'}</dd></div>
            <div><dt className="text-[0.625rem] font-bold tracking-[0.12em] text-white/70 uppercase">Participação</dt><dd className="mt-1 text-xl font-bold tabular-nums sm:text-2xl">{ica.participacao != null ? `${fmt(Number(ica.participacao))}%` : '—'}</dd></div>
            <div><dt className="text-[0.625rem] font-bold tracking-[0.12em] text-white/70 uppercase">Escolas</dt><dd className="mt-1 text-xl font-bold tabular-nums sm:text-2xl">{escolas.length || '—'}</dd></div>
          </dl>
        </section>

        {/* Agenda das próximas duas semanas */}
        <section className="cartao flex flex-col overflow-hidden">
          <header className="flex items-start justify-between gap-3 px-6 pt-5 pb-4">
            <div>
              <h2 className="text-[1.0625rem] font-bold tracking-[-0.02em]">Próximos compromissos</h2>
              <p className="text-sm text-muted-foreground">Reuniões, formações e visitas · 15 dias</p>
            </div>
            <Link to="/rede/agenda" className="inline-flex shrink-0 items-center gap-1.5 text-sm font-semibold text-primary">Agenda <ArrowRight className="size-4" /></Link>
          </header>
          {eventos.data?.length ? (
            <ol className="divide-y border-t">
              {eventos.data.slice(0, 6).map((e) => {
                const t = TIPOS[e.tipo as Tipo] ?? TIPOS.outro
                const d = new Date(e.inicio)
                return (
                  <li key={e.id} className="flex items-center gap-4 px-6 py-3">
                    <span className="grid w-11 shrink-0 text-center leading-tight">
                      <span className="text-[0.625rem] font-bold text-muted-foreground uppercase">{d.toLocaleDateString('pt-BR', { weekday: 'short' }).replace('.', '')}</span>
                      <span className="text-lg font-bold tabular-nums">{d.getDate()}</span>
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-semibold">{e.titulo}</span>
                      <span className="flex items-center gap-1.5 text-xs text-muted-foreground">
                        <span className="size-2 shrink-0 rounded-full" style={{ background: t.cor }} />{t.nome} · {horario(e)}{e.local ? ` · ${e.local}` : ''}
                      </span>
                    </span>
                  </li>
                )
              })}
            </ol>
          ) : (
            <div className="grid flex-1 place-items-center border-t px-6 py-8 text-center">
              <p className="text-sm text-muted-foreground">Nenhum compromisso marcado.<br />
                <Link to="/rede/agenda" className="font-semibold text-primary">Agendar uma reunião com as escolas</Link>
              </p>
            </div>
          )}
        </section>
      </Entrada>

      <Secao titulo="Comunicação" />
      <Entrada ordem={2} className="grid grid-cols-1 gap-5 md:grid-cols-3">
        <Link to="/rede/comunicados" className="cartao flex items-center gap-4 p-5 transition-shadow hover:shadow-md">
          <span className="grid size-11 shrink-0 place-items-center rounded-full bg-[#e8f2fd] text-primary"><Megaphone className="size-5" /></span>
          <span className="min-w-0">
            <span className="block font-bold">Comunicados</span>
            <span className="block truncate text-sm text-muted-foreground">{comunicados[0] ? `Último: ${comunicados[0].titulo}` : 'Avise escolas e coordenação'}</span>
          </span>
        </Link>
        <Link to="/rede/plano" className="cartao flex items-center gap-4 p-5 transition-shadow hover:shadow-md">
          <span className="grid size-11 shrink-0 place-items-center rounded-full bg-[#e3f5ea] text-[#248a57]"><ListChecks className="size-5" /></span>
          <span className="min-w-0">
            <span className="block font-bold">Plano de ação</span>
            <span className="block truncate text-sm text-muted-foreground">{abertas ? `${abertas} em aberto${atrasadas ? ` · ${atrasadas} atrasadas` : ''}` : 'Encaminhamentos com prazo'}</span>
          </span>
        </Link>
        <Link to="/rede/contatos" className="cartao flex items-center gap-4 p-5 transition-shadow hover:shadow-md">
          <span className="grid size-11 shrink-0 place-items-center rounded-full bg-muted text-foreground"><Users className="size-5" /></span>
          <span className="min-w-0">
            <span className="block font-bold">Contatos</span>
            <span className="block truncate text-sm text-muted-foreground">WhatsApp de diretores e coordenação</span>
          </span>
        </Link>
      </Entrada>

      <Secao titulo="Rede" />
      <Entrada ordem={3} className="grid grid-cols-1 gap-5 md:grid-cols-3">
        <Link to="/rede/avaliacoes" className="cartao block p-5 transition-shadow hover:shadow-md">
          <p className={rotulo}>IDEB · rede municipal</p>
          <div className="mt-3 grid grid-cols-2 gap-4">
            <div><p className="text-xs text-muted-foreground">Anos iniciais {ideb5?.edicao ?? ''}</p><p className="text-3xl font-bold tracking-[-0.02em] tabular-nums">{ideb5 ? fmt(Number(ideb5.valor)) : '—'}</p></div>
            <div><p className="text-xs text-muted-foreground">Anos finais {ideb9?.edicao ?? ''}</p><p className="text-3xl font-bold tracking-[-0.02em] tabular-nums">{ideb9 ? fmt(Number(ideb9.valor)) : '—'}</p></div>
          </div>
        </Link>
        <Link to="/rede/selo" className="cartao flex items-center gap-4 p-5 transition-shadow hover:shadow-md">
          <span className="grid size-12 shrink-0 place-items-center rounded-full" style={{ background: `color-mix(in srgb, ${COR_SELO[selo.data?.nivel ?? ''] ?? '#8e8e93'} 18%, white)`, color: COR_SELO[selo.data?.nivel ?? ''] ?? '#8e8e93' }}><Medal className="size-6" /></span>
          <span>
            <span className={rotulo}>Selo CNCA {selo.data?.ano ?? ''}</span>
            <span className="mt-1 block text-2xl font-bold">{selo.data ? NOME_SELO[selo.data.nivel] : 'Sem registro'}</span>
          </span>
        </Link>
        <Link to="/rede/equipe" className="cartao block p-5 transition-shadow hover:shadow-md">
          <p className={rotulo}>Equipe com acesso</p>
          <dl className="mt-3 grid grid-cols-3 gap-3">
            <div><dt className="text-xs text-muted-foreground">Coord.</dt><dd className="text-2xl font-bold tabular-nums">{coordenadores}</dd></div>
            <div><dt className="text-xs text-muted-foreground">Diretores</dt><dd className="text-2xl font-bold tabular-nums">{comDiretor.size - (comDiretor.has(null) ? 1 : 0)}</dd></div>
            <div><dt className="text-xs text-muted-foreground">Escolas</dt><dd className="text-2xl font-bold tabular-nums">{escolas.length}</dd></div>
          </dl>
        </Link>
      </Entrada>

      {abaixo.length > 0 && (
        <>
          <Secao titulo="Escolas com menor resultado" />
          <Entrada ordem={4} className="cartao overflow-hidden">
            <p className="border-b px-6 py-3 text-sm text-muted-foreground">Menor % de estudantes no padrão adequado no 2º ano (SisPAE {esc.edicao}, língua portuguesa)</p>
            <ol className="grid divide-y sm:grid-cols-5 sm:divide-x sm:divide-y-0">
              {abaixo.map((e) => (
                <li key={e.id} className="flex items-center gap-3 px-6 py-4 sm:block sm:px-5">
                  <School className="size-4 shrink-0 text-muted-foreground sm:mb-2" />
                  <span className="min-w-0 flex-1 text-sm leading-snug font-semibold sm:line-clamp-2 sm:block sm:min-h-[2.5rem]" title={e.nome}>{e.nome}</span>
                  <span className="text-xl font-bold tabular-nums text-[color-mix(in_srgb,var(--h-2),black_25%)] sm:mt-1 sm:block">{fmt(e.valor)}%</span>
                </li>
              ))}
            </ol>
          </Entrada>
        </>
      )}

      <Secao titulo="Alfabetização" />
      <BlocoIca limiteRanking={8} />
    </>
  )
}
