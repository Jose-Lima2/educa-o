import { CalendarPlus, ChevronLeft, ChevronRight } from 'lucide-react'
import { useState } from 'react'
import {
  CalendarioMes, ChipEvento, EventoDetalhe, EventoDialog, TIPOS, dataLonga, diaIso, gradeDoMes, horario, useEventos, type Evento, type Tipo,
} from '@/components/carta/agenda'
import { CabecalhoPagina } from '@/components/carta/cabecalho'
import { Painel, Vazio } from '@/components/carta/painel'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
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
        filtros={podeCriar && <Button onClick={() => criar(selecionado)}><CalendarPlus /> {rotuloCriar}</Button>}
      />
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-[minmax(0,1fr)_20rem]">
        <Painel
          titulo={<span className="inline-block first-letter:uppercase">{mes.toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' })}</span>}
          acoes={
            <div className="flex items-center gap-1">
              <Button variant="outline" size="sm" onClick={() => { setDirecao(0); setMes(new Date(hoje.getFullYear(), hoje.getMonth(), 1)); setSelecionado(diaIso(hoje)) }}>Hoje</Button>
              <Button variant="ghost" size="icon" aria-label="Mês anterior" onClick={() => irPara(-1)}><ChevronLeft /></Button>
              <Button variant="ghost" size="icon" aria-label="Próximo mês" onClick={() => irPara(1)}><ChevronRight /></Button>
            </div>
          }
        >
          <CalendarioMes
            mes={mes}
            direcao={direcao}
            eventos={(eventos.data ?? []).filter(visivel)}
            selecionado={selecionado}
            onSelecionar={(d) => setSelecionado(diaIso(d))}
            onAbrir={setAberto}
            onCriar={podeCriar ? (d) => criar(diaIso(d)) : undefined}
          />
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
