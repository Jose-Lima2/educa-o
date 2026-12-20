import { useQuery, useQueryClient } from '@tanstack/react-query'
import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import { CalendarPlus, Clock, ListChecks, Mail, MapPin, MessageCircle, Phone, Plus, UserRound, Users } from 'lucide-react'
import { Link, useLocation } from 'react-router'
import { useState, type FormEvent } from 'react'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import type { Tables } from '@/lib/database.types'
import { mensagemErro } from '@/lib/erros'
import { NOME_SEGMENTO, podeGerir } from '@/lib/permissoes'
import { useEscolas, useMunicipio } from '@/lib/dados'
import { useSessao } from '@/lib/sessao'
import { supabase, type Segmento } from '@/lib/supabase'
import { cn } from '@/lib/utils'
import { Campo, ErroForm, Seletor } from './campo'
import { PalestranteDialog, type Palestrante } from './palestrante-dialog'

export type Evento = Tables<'agenda'> & { palestrante: Palestrante | null }
export type Tipo = 'formacao' | 'reuniao' | 'visita' | 'avaliacao' | 'entrega' | 'outro'

export const TIPOS: Record<Tipo, { nome: string; cor: string }> = {
  formacao: { nome: 'Formação', cor: 'var(--h-5)' },
  reuniao: { nome: 'Reunião', cor: 'var(--h-6)' },
  visita: { nome: 'Visita às escolas', cor: 'var(--h-4)' },
  avaliacao: { nome: 'Avaliação', cor: 'var(--h-2)' },
  entrega: { nome: 'Prazo de entrega', cor: 'var(--h-1)' },
  outro: { nome: 'Outro', cor: 'var(--muted-foreground)' },
}

// ---------- datas (sempre no fuso do navegador) ----------
export const diaIso = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
const hora = (iso: string) => new Date(iso).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })
export const dataLonga = (d: Date) => d.toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' })
export const horario = (e: Evento) => (e.fim ? `${hora(e.inicio)} – ${hora(e.fim)}` : hora(e.inicio))

// Grade de 6 semanas começando no domingo
export function gradeDoMes(mes: Date) {
  const primeiro = new Date(mes.getFullYear(), mes.getMonth(), 1)
  const inicio = new Date(primeiro)
  inicio.setDate(1 - primeiro.getDay())
  return Array.from({ length: 42 }, (_, i) => new Date(inicio.getFullYear(), inicio.getMonth(), inicio.getDate() + i))
}

// Eventos visíveis a quem está logado (o RLS já filtra por município, segmento e escola)
export function useEventos(de: Date, ate: Date, segmento: Segmento | null, soFormacoes: boolean) {
  return useQuery({
    queryKey: ['agenda', diaIso(de), diaIso(ate), segmento, soFormacoes],
    queryFn: async () => {
      let q = supabase.from('agenda').select('*, palestrante:palestrantes(*)')
        .gte('inicio', de.toISOString()).lt('inicio', ate.toISOString()).order('inicio')
      if (segmento) q = q.or(`segmento.is.null,segmento.eq.${segmento}`)
      if (soFormacoes) q = q.eq('tipo', 'formacao')
      const { data, error } = await q
      if (error) throw error
      return data as Evento[]
    },
  })
}

export function ChipEvento({ evento, onAbrir, compacto }: { evento: Evento; onAbrir: (e: Evento) => void; compacto?: boolean }) {
  const t = TIPOS[evento.tipo as Tipo] ?? TIPOS.outro
  return (
    <button
      type="button"
      title={evento.titulo}
      onClick={(ev) => { ev.stopPropagation(); onAbrir(evento) }}
      className="flex w-full min-w-0 items-center gap-1.5 rounded-[5px] px-1.5 py-0.5 text-left text-xs transition-[filter,transform] hover:brightness-95 active:scale-[0.98]"
      style={{ background: `color-mix(in srgb, ${t.cor} 16%, var(--card))` }}
    >
      <span className="size-1.5 shrink-0 rounded-full" style={{ background: t.cor }} aria-hidden />
      {!compacto && <span className="shrink-0 tabular-nums text-muted-foreground">{hora(evento.inicio)}</span>}
      <span className="truncate font-medium">{evento.titulo}</span>
    </button>
  )
}

const SEMANA = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb']

export function CalendarioMes({ mes, direcao, eventos, selecionado, onSelecionar, onAbrir, onCriar }: {
  mes: Date
  direcao: number
  eventos: Evento[]
  selecionado: string
  onSelecionar: (dia: Date) => void
  onAbrir: (e: Evento) => void
  onCriar?: (dia: Date) => void
}) {
  const reduzir = useReducedMotion()
  const hoje = diaIso(new Date())
  const porDia = new Map<string, Evento[]>()
  for (const e of eventos) {
    const k = diaIso(new Date(e.inicio))
    porDia.set(k, [...(porDia.get(k) ?? []), e])
  }
  return (
    <div className="overflow-hidden rounded-xl border">
      <div className="grid grid-cols-7 border-b bg-muted/50">
        {SEMANA.map((d) => <div key={d} className="px-2 py-1.5 text-xs font-medium text-muted-foreground">{d}</div>)}
      </div>
      <AnimatePresence mode="popLayout" initial={false} custom={direcao}>
        <motion.div
          key={diaIso(mes)}
          role="grid"
          initial={reduzir ? false : { opacity: 0, x: direcao * 24, filter: 'blur(2px)' }}
          animate={{ opacity: 1, x: 0, filter: 'blur(0px)' }}
          exit={reduzir ? undefined : { opacity: 0, x: direcao * -24 }}
          transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
          className="grid grid-cols-7"
        >
          {gradeDoMes(mes).map((dia) => {
            const k = diaIso(dia)
            const evs = porDia.get(k) ?? []
            const fora = dia.getMonth() !== mes.getMonth()
            const sel = k === selecionado
            return (
              <div
                key={k}
                role="gridcell"
                aria-selected={sel}
                className={cn(
                  'group relative min-h-16 border-r border-b p-1 transition-colors last:border-r-0 sm:min-h-26 sm:p-1.5 [&:nth-child(7n)]:border-r-0 [&:nth-last-child(-n+7)]:border-b-0',
                  fora ? 'bg-muted/30' : 'bg-card hover:bg-accent/40',
                  sel && 'bg-accent/70 hover:bg-accent/70',
                )}
              >
                <div className="flex items-center justify-between">
                  <button
                    type="button"
                    onClick={() => onSelecionar(dia)}
                    aria-label={dataLonga(dia)}
                    className={cn(
                      // o ::after cobre a célula inteira: clicar em qualquer ponto do dia seleciona
                      'grid size-6 place-items-center rounded-full text-xs tabular-nums transition-colors after:absolute after:inset-0 after:content-[""]',
                      fora && 'text-muted-foreground/60',
                      k === hoje && 'bg-primary font-semibold text-primary-foreground',
                      sel && k !== hoje && 'ring-1 ring-primary',
                    )}
                  >
                    {dia.getDate()}
                  </button>
                  {onCriar && (
                    <button
                      type="button"
                      onClick={(e) => { e.stopPropagation(); onCriar(dia) }}
                      aria-label={`Marcar em ${dataLonga(dia)}`}
                      className="relative z-10 hidden size-6 place-items-center rounded-xl text-muted-foreground opacity-0 transition-opacity group-hover:opacity-100 hover:bg-background hover:text-foreground focus-visible:opacity-100 sm:grid"
                    >
                      <Plus className="size-3.5" />
                    </button>
                  )}
                </div>
                <ul className="relative z-10 mt-1 hidden space-y-0.5 sm:block">
                  {evs.slice(0, 3).map((e) => <li key={e.id}><ChipEvento evento={e} onAbrir={onAbrir} /></li>)}
                  {evs.length > 3 && <li className="px-1.5 text-xs text-muted-foreground">+{evs.length - 3} mais</li>}
                </ul>
                <div className="mt-1 flex flex-wrap gap-0.5 sm:hidden" aria-hidden>
                  {evs.slice(0, 4).map((e) => (
                    <span key={e.id} className="size-1.5 rounded-full" style={{ background: (TIPOS[e.tipo as Tipo] ?? TIPOS.outro).cor }} />
                  ))}
                </div>
              </div>
            )
          })}
        </motion.div>
      </AnimatePresence>
    </div>
  )
}

// Texto do convite (WhatsApp) e link para o Google Agenda
function convite(e: Evento) {
  return [`*${e.titulo}*`, `${dataLonga(new Date(e.inicio))}, ${horario(e)}`, e.local && `Local: ${e.local}`, e.publico && `Público: ${e.publico}`, e.descricao].filter(Boolean).join('\n')
}
function linkGoogle(e: Evento) {
  const z = (iso: string) => new Date(iso).toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '')
  const fim = e.fim ?? new Date(new Date(e.inicio).getTime() + 3600e3).toISOString()
  const q = new URLSearchParams({ action: 'TEMPLATE', text: e.titulo, dates: `${z(e.inicio)}/${z(fim)}`, details: e.descricao ?? '', location: e.local ?? '' })
  return `https://calendar.google.com/calendar/render?${q}`
}

// ---------- detalhe do evento ----------
export function EventoDetalhe({ evento, onFechar, onEditar }: { evento: Evento | null; onFechar: () => void; onEditar: (e: Evento) => void }) {
  const { claims } = useSessao()
  const qc = useQueryClient()
  const [confirmar, setConfirmar] = useState(false)
  const [erro, setErro] = useState<string | null>(null)
  const pode = evento ? podeGerir(claims, evento.segmento) : false
  // plano de ação da mesma área da página (rede, anos iniciais ou escola)
  const base = '/' + (useLocation().pathname.split('/')[1] ?? 'rede')
  const t = evento ? TIPOS[evento.tipo as Tipo] ?? TIPOS.outro : TIPOS.outro

  async function excluir() {
    const { error } = await supabase.from('agenda').delete().eq('id', evento!.id)
    if (error) return setErro(mensagemErro(error))
    await qc.invalidateQueries({ queryKey: ['agenda'] })
    onFechar()
  }

  return (
    <Dialog open={!!evento} onOpenChange={(a) => { if (!a) { setConfirmar(false); setErro(null); onFechar() } }}>
      <DialogContent className="sm:max-w-md">
        {evento && (
          <>
            <DialogHeader>
              <span className="flex items-center gap-1.5 text-xs font-medium" style={{ color: `color-mix(in oklch, ${t.cor} 70%, var(--foreground))` }}>
                <span className="size-2 rounded-full" style={{ background: t.cor }} /> {t.nome}
                {evento.segmento && <span className="text-muted-foreground">· {NOME_SEGMENTO[evento.segmento]}</span>}
              </span>
              <DialogTitle className="text-xl">{evento.titulo}</DialogTitle>
              <DialogDescription className="first-letter:uppercase">{dataLonga(new Date(evento.inicio))}</DialogDescription>
            </DialogHeader>
            <ul className="grid gap-2 text-sm">
              <li className="flex items-center gap-2"><Clock className="size-4 text-muted-foreground" /> {horario(evento)}</li>
              {evento.local && <li className="flex items-center gap-2"><MapPin className="size-4 text-muted-foreground" /> {evento.local}</li>}
              {evento.publico && <li className="flex items-center gap-2"><Users className="size-4 text-muted-foreground" /> {evento.publico}</li>}
            </ul>
            {evento.descricao && <p className="text-sm whitespace-pre-line text-muted-foreground">{evento.descricao}</p>}
            {evento.palestrante && (
              <div className="rounded-xl border bg-muted/40 p-3">
                <p className="flex items-center gap-2 font-medium"><UserRound className="size-4 text-muted-foreground" /> {evento.palestrante.nome}</p>
                {(evento.palestrante.titulacao || evento.palestrante.instituicao) && (
                  <p className="mt-0.5 pl-6 text-sm text-muted-foreground">{[evento.palestrante.titulacao, evento.palestrante.instituicao].filter(Boolean).join(' · ')}</p>
                )}
                <div className="mt-2 flex flex-wrap gap-3 pl-6 text-sm">
                  {evento.palestrante.email && <a className="inline-flex items-center gap-1 text-primary underline-offset-4 hover:underline" href={`mailto:${evento.palestrante.email}`}><Mail className="size-3.5" /> {evento.palestrante.email}</a>}
                  {evento.palestrante.telefone && <a className="inline-flex items-center gap-1 text-primary underline-offset-4 hover:underline" href={`tel:${evento.palestrante.telefone}`}><Phone className="size-3.5" /> {evento.palestrante.telefone}</a>}
                </div>
              </div>
            )}
            <div className="flex flex-wrap gap-2">
              <Button asChild size="sm" variant="outline">
                <a href={`https://wa.me/?text=${encodeURIComponent(convite(evento))}`} target="_blank" rel="noopener noreferrer"><MessageCircle /> Convidar no WhatsApp</a>
              </Button>
              <Button asChild size="sm" variant="outline">
                <a href={linkGoogle(evento)} target="_blank" rel="noopener noreferrer"><CalendarPlus /> Google Agenda</a>
              </Button>
              {pode && (
                <Button asChild size="sm" variant="outline">
                  <Link to={`${base}/plano?agenda=${evento.id}&titulo=${encodeURIComponent(evento.titulo)}`}><ListChecks /> Criar encaminhamento</Link>
                </Button>
              )}
            </div>
            <ErroForm>{erro}</ErroForm>
            {pode && (
              <DialogFooter>
                {confirmar ? (
                  <>
                    <Button variant="outline" onClick={() => setConfirmar(false)}>Manter</Button>
                    <Button variant="destructive" onClick={excluir}>Excluir de vez</Button>
                  </>
                ) : (
                  <>
                    <Button variant="ghost" className="text-destructive hover:text-destructive" onClick={() => setConfirmar(true)}>Excluir</Button>
                    <Button onClick={() => onEditar(evento)}>Editar</Button>
                  </>
                )}
              </DialogFooter>
            )}
          </>
        )}
      </DialogContent>
    </Dialog>
  )
}

// ---------- criar / editar ----------
const horaDe = (iso: string | null | undefined) => (iso ? new Date(iso).toTimeString().slice(0, 5) : '')

export function EventoDialog({ aberto, onFechar, dia, evento, segmentoPagina, tipoFixo }: {
  aberto: boolean
  onFechar: () => void
  dia: string // AAAA-MM-DD
  evento?: Evento | null
  segmentoPagina: Segmento | null
  tipoFixo?: Tipo
}) {
  const { claims } = useSessao()
  const qc = useQueryClient()
  const [tipo, setTipo] = useState<Tipo>((evento?.tipo as Tipo) ?? tipoFixo ?? 'reuniao')
  const [palestranteId, setPalestranteId] = useState(evento?.palestrante_id ?? '')
  const [novoPalestrante, setNovoPalestrante] = useState(false)
  const [erro, setErro] = useState<string | null>(null)
  const [salvando, setSalvando] = useState(false)
  const ehGerente = claims?.papel === 'gerente'
  const m = useMunicipio().data?.id
  const escolas = useEscolas().data ?? []

  const palestrantes = useQuery({
    queryKey: ['palestrantes'],
    enabled: aberto && tipo === 'formacao',
    queryFn: async () => {
      const { data, error } = await supabase.from('palestrantes').select('*').order('nome')
      if (error) throw error
      return data
    },
  })

  async function salvar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const f = new FormData(e.currentTarget)
    const data = String(f.get('data'))
    const inicio = new Date(`${data}T${f.get('inicio')}`)
    const fimTxt = String(f.get('fim') ?? '')
    const fim = fimTxt ? new Date(`${data}T${fimTxt}`) : null
    if (fim && fim < inicio) return setErro('O horário de término é antes do início.')
    const seg = ehGerente ? ((String(f.get('segmento')) || null) as Segmento | null) : claims!.segmento!
    const linha = {
      tipo,
      titulo: String(f.get('titulo')).trim(),
      inicio: inicio.toISOString(),
      fim: fim?.toISOString() ?? null,
      local: String(f.get('local') ?? '').trim() || null,
      publico: String(f.get('publico') ?? '').trim() || null,
      descricao: String(f.get('descricao') ?? '').trim() || null,
      segmento: seg,
      palestrante_id: tipo === 'formacao' && palestranteId ? palestranteId : null,
      // Visita a uma escola específica (conta nas escolas visitadas do mês)
      escola_id: tipo === 'visita' ? String(f.get('escola_id') ?? '') || null : null,
    }
    setSalvando(true)
    const { error } = evento
      ? await supabase.from('agenda').update(linha).eq('id', evento.id)
      : await supabase.from('agenda').insert({ ...linha, municipio_id: claims?.municipioId ?? m! })
    setSalvando(false)
    if (error) return setErro(mensagemErro(error))
    await qc.invalidateQueries({ queryKey: ['agenda'] })
    onFechar()
  }

  const formacao = tipo === 'formacao'
  return (
    <>
      <Dialog open={aberto} onOpenChange={(a) => !a && onFechar()}>
        <DialogContent className="max-h-[92svh] overflow-y-auto sm:max-w-xl">
          <DialogHeader>
            <DialogTitle>{evento ? 'Editar compromisso' : formacao ? 'Marcar formação' : 'Novo compromisso'}</DialogTitle>
            <DialogDescription>
              As escolas que atendem o segmento escolhido acompanham este compromisso na agenda delas.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={salvar} className="grid gap-3 sm:grid-cols-6">
            {!tipoFixo && (
              <Campo rotulo="Tipo" className="sm:col-span-3">
                <Seletor value={tipo} onChange={(e) => setTipo(e.target.value as Tipo)}>
                  {Object.entries(TIPOS).map(([k, v]) => <option key={k} value={k}>{v.nome}</option>)}
                </Seletor>
              </Campo>
            )}
            <Campo rotulo="Segmento" className={tipoFixo ? 'sm:col-span-6' : 'sm:col-span-3'}>
              {ehGerente ? (
                <Seletor name="segmento" defaultValue={evento ? evento.segmento ?? '' : segmentoPagina ?? ''}>
                  <option value="">Toda a rede</option>
                  {Object.entries(NOME_SEGMENTO).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                </Seletor>
              ) : (
                <Input value={claims?.segmento ? NOME_SEGMENTO[claims.segmento] : ''} disabled />
              )}
            </Campo>
            {tipo === 'visita' && (
              <Campo rotulo="Escola visitada" className="sm:col-span-6">
                <Seletor name="escola_id" defaultValue={evento?.escola_id ?? ''}>
                  <option value="">Várias escolas / não definida</option>
                  {escolas.map((e) => <option key={e.id} value={e.id}>{e.nome}</option>)}
                </Seletor>
              </Campo>
            )}
            <Campo rotulo={formacao ? 'Tema da formação' : 'Título'} className="sm:col-span-6">
              <Input name="titulo" required minLength={3} defaultValue={evento?.titulo} placeholder={formacao ? 'Ex.: Consciência fonológica no 1º ano' : ''} />
            </Campo>
            <Campo rotulo="Data" className="sm:col-span-2">
              <Input name="data" type="date" required defaultValue={evento ? diaIso(new Date(evento.inicio)) : dia} />
            </Campo>
            <Campo rotulo="Início" className="sm:col-span-2">
              <Input name="inicio" type="time" required defaultValue={horaDe(evento?.inicio) || '08:00'} />
            </Campo>
            <Campo rotulo="Término" className="sm:col-span-2">
              <Input name="fim" type="time" defaultValue={horaDe(evento?.fim) || (evento ? '' : '12:00')} />
            </Campo>
            <Campo rotulo="Local" className="sm:col-span-3">
              <Input name="local" defaultValue={evento?.local ?? ''} placeholder="Ex.: Auditório da Secretaria ou link" />
            </Campo>
            <Campo rotulo="Público" className="sm:col-span-3">
              <Input name="publico" defaultValue={evento?.publico ?? ''} placeholder="Ex.: Professores do 1º e 2º ano" />
            </Campo>
            {formacao && (
              <div className="grid gap-1.5 sm:col-span-6">
                <span className="text-sm font-medium">Palestrante</span>
                <div className="flex gap-2">
                  <Seletor value={palestranteId} onChange={(e) => setPalestranteId(e.target.value)} aria-label="Palestrante">
                    <option value="">{palestrantes.isLoading ? 'Carregando…' : 'A definir'}</option>
                    {palestrantes.data?.map((p) => <option key={p.id} value={p.id}>{p.nome}{p.instituicao ? ` · ${p.instituicao}` : ''}</option>)}
                  </Seletor>
                  <Button type="button" variant="outline" className="shrink-0" onClick={() => setNovoPalestrante(true)}>
                    <Plus /> Novo
                  </Button>
                </div>
              </div>
            )}
            <Campo rotulo="Descrição" className="sm:col-span-6">
              <Textarea name="descricao" rows={3} defaultValue={evento?.descricao ?? ''} placeholder="Pauta, materiais, orientações" />
            </Campo>
            <div className="sm:col-span-6"><ErroForm>{erro}</ErroForm></div>
            <DialogFooter className="sm:col-span-6">
              <Button type="button" variant="outline" onClick={onFechar}>Cancelar</Button>
              <Button type="submit" disabled={salvando}><CalendarPlus /> {salvando ? 'Salvando…' : evento ? 'Salvar alterações' : 'Marcar na agenda'}</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
      <PalestranteDialog aberto={novoPalestrante} onFechar={() => setNovoPalestrante(false)} onSalvo={(p) => setPalestranteId(p.id)} />
    </>
  )
}
