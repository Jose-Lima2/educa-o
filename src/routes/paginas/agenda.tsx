import { CalendarPlus, ChevronLeft, ChevronRight, Download } from 'lucide-react'
import { useState } from 'react'
import {
  CalendarioMes, ChipEvento, EventoDetalhe, EventoDialog, TIPOS, dataLonga, diaIso, gradeDoMes, horario, useEventos, type Evento, type Tipo,
} from '@/components/carta/agenda'
import { faixaKpi, Kpi } from '@/components/carta/acompanhamento'
import { CabecalhoPagina } from '@/components/carta/cabecalho'
import { Painel, Vazio } from '@/components/carta/painel'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { useEscolas } from '@/lib/dados'
import { podeGerir } from '@/lib/permissoes'
import { useSessao } from '@/lib/sessao'
import type { Segmento } from '@/lib/supabase'

// Agenda da rede/segmento. Com soFormacoes vira o calendário de formações.
export default function Agenda({ segmento = null, soFormacoes = false }: { segmento?: Segmento | null; soFormacoes?: boolean }) {
  const { claims } = useSessao()
  const hoje = new Date()
  const [mes, setMes] = useState(new Date(hoje.getFullYear(), hoje.getMonth(), 1))
  const [direcao, setDirecao] = useState(0)
  const [selecionado, setSelecionado] = useState(diaIso(hoje))
  const [aberto, setAberto] = useState<Evento | null>(null)
  const [form, setForm] = useState<{ dia: string; evento?: Evento } | null>(null)
  const [modo, setModo] = useState<'mes' | 'lista'>('mes')
  const [ocultos, setOcultos] = useState<Set<string>>(new Set())
  const alternar = (k: string) => setOcultos((o) => { const n = new Set(o); if (n.has(k)) n.delete(k); else n.add(k); return n })
  const visivel = (e: Evento) => !ocultos.has(e.tipo)

  const grade = gradeDoMes(mes)
  const eventos = useEventos(grade[0]!, new Date(grade[41]!.getTime() + 864e5), segmento, soFormacoes)
  const amanha = new Date(hoje.getFullYear(), hoje.getMonth(), hoje.getDate())
  const proximos = useEventos(amanha, new Date(amanha.getTime() + 60 * 864e5), segmento, soFormacoes)

  // Quem cria: gerente (qualquer segmento) ou coordenação do segmento da página
  const podeCriar = podeGerir(claims, segmento) || (claims?.papel === 'gerente' && !!claims.municipioId)
  const doDia = (eventos.data ?? []).filter((e) => visivel(e) && diaIso(new Date(e.inicio)) === selecionado)
  const proxVisiveis = (proximos.data ?? []).filter(visivel)
  const diaSel = new Date(`${selecionado}T12:00:00`)
  const totalEscolas = useEscolas().data?.length ?? 0

  // Só os compromissos do mês exibido (a grade inclui dias dos meses vizinhos)
  const doMes = (eventos.data ?? []).filter((e) => { const d = new Date(e.inicio); return d.getMonth() === mes.getMonth() && d.getFullYear() === mes.getFullYear() })
  const conta = (t: Tipo) => doMes.filter((e) => e.tipo === t).length
  const visitadas = new Set(doMes.filter((e) => e.tipo === 'visita' && e.escola_id).map((e) => e.escola_id)).size
  const grupos = new Map<string, Evento[]>()
  for (const e of doMes.filter(visivel)) { const k = diaIso(new Date(e.inicio)); grupos.set(k, [...(grupos.get(k) ?? []), e]) }
  const porDia = [...grupos].sort(([a], [b]) => a.localeCompare(b))
  const nomeMes = mes.toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' })

  const irPara = (delta: number) => {
    setDirecao(delta)
    setMes(new Date(mes.getFullYear(), mes.getMonth() + delta, 1))
  }
  const criar = (dia: string) => setForm({ dia })
  const rotuloCriar = soFormacoes ? 'Marcar formação' : 'Novo compromisso'

  return (
    <>
      <CabecalhoPagina
        titulo={soFormacoes ? 'Calendário de formações' : 'Agenda'}
        descricao={
          soFormacoes
            ? 'Clique em um dia para marcar uma formação e definir o palestrante. As escolas do segmento acompanham tudo por aqui.'
            : 'Compromissos da coordenação. As escolas acompanham o que vale para o segmento que atendem.'
        }
        filtros={<>
          {doMes.length > 0 && <Button variant="outline" className="h-10" onClick={() => baixarIcs(doMes.filter(visivel), `agenda-${diaIso(mes).slice(0, 7)}.ics`)}><Download /> Baixar o mês</Button>}
          {podeCriar && <Button onClick={() => criar(selecionado)}><CalendarPlus /> {rotuloCriar}</Button>}
        </>}
      />
      {!soFormacoes && (
        <dl className={faixaKpi}>
          <Kpi rotulo="Compromissos no mês" valor={doMes.length} nota={<span className="first-letter:uppercase">{nomeMes}</span>} />
          <Kpi rotulo="Reuniões" valor={conta('reuniao')} nota={`${conta('avaliacao')} ${conta('avaliacao') === 1 ? 'avaliação' : 'avaliações'} · ${conta('entrega')} ${conta('entrega') === 1 ? 'entrega' : 'entregas'}`} />
          <Kpi rotulo="Formações" valor={conta('formacao')} nota="com a equipe das escolas" />
          <Kpi rotulo="Escolas visitadas" valor={<>{visitadas}{totalEscolas ? <span className="text-base text-muted-foreground">/{totalEscolas}</span> : null}</>} nota={`${conta('visita')} ${conta('visita') === 1 ? 'visita marcada' : 'visitas marcadas'} no mês`} />
        </dl>
      )}
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-[minmax(0,1fr)_20rem]">
        <Painel
          titulo={<span className="inline-block first-letter:uppercase">{nomeMes}</span>}
          acoes={
            <div className="flex flex-wrap items-center gap-1">
              <Tabs value={modo} onValueChange={(v) => setModo(v as 'mes' | 'lista')} className="mr-1">
                <TabsList><TabsTrigger value="mes">Mês</TabsTrigger><TabsTrigger value="lista">Lista</TabsTrigger></TabsList>
              </Tabs>
              <Button variant="outline" size="sm" onClick={() => { setDirecao(0); setMes(new Date(hoje.getFullYear(), hoje.getMonth(), 1)); setSelecionado(diaIso(hoje)) }}>Hoje</Button>
              <Button variant="ghost" size="icon" aria-label="Mês anterior" onClick={() => irPara(-1)}><ChevronLeft /></Button>
              <Button variant="ghost" size="icon" aria-label="Próximo mês" onClick={() => irPara(1)}><ChevronRight /></Button>
            </div>
          }
        >
          {modo === 'lista' ? (
            porDia.length ? (
              <ol className="divide-y">
                {porDia.map(([dia, evs]) => (
                  <li key={dia} className="grid grid-cols-[5.5rem_1fr] gap-3 py-3 first:pt-0">
                    <button type="button" onClick={() => setSelecionado(dia)} className="text-left text-sm">
                      <span className="block text-xl leading-none font-bold tabular-nums">{dia.slice(8)}</span>
                      <span className="text-xs text-muted-foreground">{new Date(`${dia}T12:00:00`).toLocaleDateString('pt-BR', { weekday: 'long' })}</span>
                    </button>
                    <ul className="grid min-w-0 gap-1.5">{evs.map((e) => <li key={e.id}><ChipEvento evento={e} onAbrir={setAberto} /></li>)}</ul>
                  </li>
                ))}
              </ol>
            ) : <p className="text-sm text-muted-foreground">Nada marcado neste mês.</p>
          ) : <CalendarioMes
            mes={mes}
            direcao={direcao}
            eventos={(eventos.data ?? []).filter(visivel)}
            selecionado={selecionado}
            onSelecionar={(d) => setSelecionado(diaIso(d))}
            onAbrir={setAberto}
            onCriar={podeCriar ? (d) => criar(diaIso(d)) : undefined}
          />}
          <ul className="mt-3 flex flex-wrap gap-1.5 text-xs" aria-label="Filtrar por tipo">
            {(Object.entries(TIPOS) as [Tipo, (typeof TIPOS)[Tipo]][])
              .filter(([k]) => !soFormacoes || k === 'formacao')
              .map(([k, t]) => (
                <li key={k}>
                  <button type="button" aria-pressed={!ocultos.has(k)} onClick={() => alternar(k)}
                    className={`flex items-center gap-1.5 rounded-full px-2.5 py-1 font-medium transition-colors ${ocultos.has(k) ? 'bg-transparent text-muted-foreground/60 line-through' : 'bg-muted text-foreground hover:bg-accent'}`}>
                    <span className="size-2 rounded-full" style={{ background: t.cor }} />{t.nome}
                  </button>
                </li>
              ))}
          </ul>
        </Painel>

        <div className="grid grid-cols-1 content-start gap-5 md:grid-cols-2 xl:grid-cols-1">
          <Painel titulo={<span className="first-letter:uppercase">{dataLonga(diaSel)}</span>}>
            {eventos.isLoading ? (
              <Skeleton className="h-16" />
            ) : doDia.length ? (
              <ul className="grid gap-1.5">
                {doDia.map((e) => <li key={e.id}><ChipEvento evento={e} onAbrir={setAberto} /></li>)}
              </ul>
            ) : (
              <p className="text-sm text-muted-foreground">Nada marcado neste dia.</p>
            )}
            {podeCriar && (
              <Button variant="outline" size="sm" className="mt-3 w-full" onClick={() => criar(selecionado)}>
                <CalendarPlus /> {rotuloCriar} neste dia
              </Button>
            )}
          </Painel>
          <Painel titulo="Próximos 60 dias">
            {proximos.isLoading ? (
              <Skeleton className="h-24" />
            ) : proxVisiveis.length ? (
              <ol className="grid gap-3">
                {proxVisiveis.slice(0, 6).map((e) => {
                  const d = new Date(e.inicio)
                  return (
                    <li key={e.id}>
                      <button type="button" onClick={() => setAberto(e)} className="flex w-full items-start gap-3 rounded-xl text-left transition-colors hover:bg-accent/50">
                        <span className="grid w-11 shrink-0 rounded-xl bg-muted py-1 text-center leading-tight">
                          <span className="text-base font-semibold tabular-nums">{d.getDate()}</span>
                          <span className="text-[11px] text-muted-foreground uppercase">{d.toLocaleDateString('pt-BR', { month: 'short' }).replace('.', '')}</span>
                        </span>
                        <span className="min-w-0 py-0.5">
                          <span className="block truncate text-sm font-medium">{e.titulo}</span>
                          <span className="block truncate text-xs text-muted-foreground">
                            {horario(e)}{e.palestrante ? ` · ${e.palestrante.nome}` : ''}
                          </span>
                        </span>
                      </button>
                    </li>
                  )
                })}
              </ol>
            ) : (
              <Vazio titulo="Agenda livre">{podeCriar ? 'Clique em um dia do calendário para marcar o primeiro compromisso.' : 'Quando a coordenação marcar algo, aparece aqui.'}</Vazio>
            )}
          </Painel>
        </div>
      </div>

      <EventoDetalhe evento={aberto} onFechar={() => setAberto(null)} onEditar={(e) => { setAberto(null); setForm({ dia: diaIso(new Date(e.inicio)), evento: e }) }} />
      {form && (
        <EventoDialog
          key={form.evento?.id ?? form.dia}
          aberto
          onFechar={() => setForm(null)}
          dia={form.dia}
          evento={form.evento}
          segmentoPagina={segmento}
          tipoFixo={soFormacoes ? 'formacao' : undefined}
        />
      )}
    </>
  )
}

// Arquivo .ics: abre no Google Agenda, Outlook ou no calendário do celular
function baixarIcs(eventos: Evento[], arquivo: string) {
  const data = (iso: string) => new Date(iso).toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '')
  const txt = (t: string) => t.replace(/([,;\\])/g, '\\$1').replace(/\n/g, '\\n')
  const linhas = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Painel da Rede//Agenda//PT']
  for (const e of eventos) {
    linhas.push('BEGIN:VEVENT', `UID:${e.id}`, `DTSTAMP:${data(new Date().toISOString())}`, `DTSTART:${data(e.inicio)}`,
      `DTEND:${data(e.fim ?? new Date(new Date(e.inicio).getTime() + 36e5).toISOString())}`, `SUMMARY:${txt(e.titulo)}`)
    if (e.descricao) linhas.push(`DESCRIPTION:${txt(e.descricao)}`)
    linhas.push('END:VEVENT')
  }
  linhas.push('END:VCALENDAR')
  const a = document.createElement('a')
  a.href = URL.createObjectURL(new Blob([linhas.join('\r\n')], { type: 'text/calendar;charset=utf-8' }))
  a.download = arquivo
  a.click()
  URL.revokeObjectURL(a.href)
}
