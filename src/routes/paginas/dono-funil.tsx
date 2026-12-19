import { useQuery } from '@tanstack/react-query'
import { CalendarClock, GripVertical, Plus, Search, Trash2 } from 'lucide-react'
import { useState, type DragEvent, type FormEvent } from 'react'
import { Link } from 'react-router'
import { CabecalhoPagina } from '@/components/carta/cabecalho'
import { Campo, ErroForm, Seletor } from '@/components/carta/campo'
import { Entrada } from '@/components/carta/entrada'
import { fmtInt } from '@/components/carta/escala'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Skeleton } from '@/components/ui/skeleton'
import { Textarea } from '@/components/ui/textarea'
import { usePara } from '@/lib/dono'
import { mensagemErro } from '@/lib/erros'
import { ETAPA, ETAPAS, resumoFunil, useFunil, useMoverEtapa, useRemoverProspeccao, useSalvarProspeccao, type Etapa, type Prospeccao } from '@/lib/funil'
import { supabase } from '@/lib/supabase'
import { cn } from '@/lib/utils'

const moeda = (v: number) => v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 })
const dataCurta = (iso: string) => new Date(iso + 'T12:00:00').toLocaleDateString('pt-BR', { day: '2-digit', month: 'short' })

export default function Funil() {
  const funil = useFunil()
  const mover = useMoverEtapa()
  const [novoIbge] = useState(() => new URLSearchParams(location.search).get('novo'))
  const [editando, setEditando] = useState<Prospeccao | 'novo' | null>(novoIbge ? 'novo' : null)
  const [sobre, setSobre] = useState<Etapa | null>(null)
  const [busca, setBusca] = useState('')
  const [dre, setDre] = useState('')
  const lista = funil.data ?? []
  const dres = [...new Set(lista.map((p) => p.panorama?.dre).filter(Boolean) as string[])].sort()
  const termo = busca.trim().toLocaleLowerCase('pt-BR')
  const visiveis = lista.filter((p) => (!dre || p.panorama?.dre === dre) && (!termo || (p.panorama?.nome ?? '').toLocaleLowerCase('pt-BR').includes(termo)))
  const r = resumoFunil(lista)
  const hoje = new Date().toISOString().slice(0, 10)

  function soltar(e: DragEvent, etapa: Etapa) {
    e.preventDefault()
    setSobre(null)
    const id = Number(e.dataTransfer.getData('text/plain'))
    const p = lista.find((x) => x.id === id)
    if (p && p.etapa !== etapa) mover.mutate({ id, etapa })
  }

  return (
    <>
      <CabecalhoPagina
        titulo="Funil de vendas"
        descricao="Cada município em negociação, da primeira conversa ao contrato. Arraste o cartão para mudar de etapa."
        filtros={<Button className="h-10 px-5" onClick={() => setEditando('novo')}><Plus /> Adicionar município</Button>}
      />

      <Entrada>
        <dl className="cartao grid grid-cols-2 overflow-hidden lg:grid-cols-4 [&>div]:px-5 [&>div]:py-4 sm:[&>div]:px-6 [&>div]:border-border [&>div:nth-child(odd)]:border-r [&>div:nth-child(-n+2)]:border-b lg:[&>div]:border-b-0 lg:[&>div:not(:last-child)]:border-r">
          <div><dt className="text-[0.6875rem] font-bold tracking-[0.12em] text-muted-foreground uppercase">Em negociação</dt><dd className="mt-1.5 text-2xl font-bold tracking-[-0.02em] tabular-nums">{moeda(r.emNegociacao)}<span className="text-sm font-medium text-muted-foreground">/mês</span></dd><p className="mt-1 text-xs text-muted-foreground">{r.abertos} {r.abertos === 1 ? 'município aberto' : 'municípios abertos'}</p></div>
          <div><dt className="text-[0.6875rem] font-bold tracking-[0.12em] text-muted-foreground uppercase">Previsão</dt><dd className="mt-1.5 text-2xl font-bold tracking-[-0.02em] text-primary tabular-nums">{moeda(r.previsto)}<span className="text-sm font-medium text-muted-foreground">/mês</span></dd><p className="mt-1 text-xs text-muted-foreground">valor × chance de cada etapa</p></div>
          <div><dt className="text-[0.6875rem] font-bold tracking-[0.12em] text-muted-foreground uppercase">Passos atrasados</dt><dd className={cn('mt-1.5 text-2xl font-bold tabular-nums', r.atrasados && 'text-[var(--h-2)]')}>{r.atrasados}</dd><p className="mt-1 text-xs text-muted-foreground">próximo passo com data vencida</p></div>
          <div><dt className="text-[0.6875rem] font-bold tracking-[0.12em] text-muted-foreground uppercase">Conversão</dt><dd className="mt-1.5 text-2xl font-bold tabular-nums">{r.conversao === null ? '—' : `${Math.round(r.conversao * 100)}%`}</dd><p className="mt-1 text-xs text-muted-foreground">fechados entre os encerrados</p></div>
        </dl>
      </Entrada>

      {lista.length > 0 && (
        <div className="mt-6 flex flex-wrap items-center gap-2">
          <label className="relative block w-full sm:w-64">
            <Search className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="Buscar município" className="pl-10" aria-label="Buscar município no funil" />
          </label>
          {dres.length > 1 && (
            <Seletor aria-label="Filtrar por DRE" value={dre} onChange={(e) => setDre(e.target.value)} className="w-full sm:w-56">
              <option value="">Todas as DREs</option>
              {dres.map((d) => <option key={d} value={d}>{d}</option>)}
            </Seletor>
          )}
          {(busca || dre) && <span className="text-sm text-muted-foreground">{visiveis.length} de {lista.length}</span>}
        </div>
      )}

      {funil.isLoading ? <Skeleton className="mt-6 h-[28rem] rounded-[24px]" /> : (
        <Entrada ordem={1} className="-mx-4 mt-4 snap-x snap-mandatory overflow-x-auto scroll-px-4 px-4 pb-4 sm:-mx-6 sm:scroll-px-6 sm:px-6 lg:-mx-8 lg:scroll-px-8 lg:px-8">
          <div className="grid min-w-max auto-cols-[minmax(16.5rem,1fr)] grid-flow-col gap-4">
            {ETAPAS.map((etapa) => {
              const cartoes = visiveis.filter((p) => p.etapa === etapa.id)
              const total = cartoes.reduce((a, p) => a + Number(p.valor_mensal ?? 0), 0)
              return (
                <section
                  key={etapa.id}
                  aria-label={etapa.nome}
                  onDragOver={(e) => { e.preventDefault(); setSobre(etapa.id) }}
                  onDragLeave={() => setSobre((s) => (s === etapa.id ? null : s))}
                  onDrop={(e) => soltar(e, etapa.id)}
                  className={cn('flex min-h-80 snap-start flex-col rounded-[24px] bg-[#ebebef] p-2.5 transition-colors', sobre === etapa.id && 'bg-[#dbe8f8] ring-2 ring-primary/40')}
                >
                  <header className="flex items-center gap-2 px-2.5 pt-1.5 pb-3">
                    <span className="size-2.5 rounded-full" style={{ background: etapa.cor }} />
                    <h2 className="text-sm font-bold">{etapa.nome}</h2>
                    <span className="rounded-full bg-card px-2 text-xs font-semibold tabular-nums">{cartoes.length}</span>
                    <span className="ml-auto text-xs font-medium text-muted-foreground tabular-nums">{total ? moeda(total) : ''}</span>
                  </header>
                  <ul className="grid gap-2">
                    {cartoes.map((p) => {
                      const aberto = etapa.id !== 'fechado' && etapa.id !== 'perdido'
                      const atrasado = aberto && !!p.proximo_em && p.proximo_em < hoje
                      const parado = aberto ? Math.floor((Date.now() - new Date(p.atualizado_em).getTime()) / 864e5) : 0
                      return (
                        <li key={p.id}>
                          <button
                            type="button"
                            draggable
                            onDragStart={(e) => { e.dataTransfer.setData('text/plain', String(p.id)); e.dataTransfer.effectAllowed = 'move' }}
                            onClick={() => setEditando(p)}
                            className="group w-full cursor-grab rounded-2xl bg-card p-3.5 text-left shadow-[0_0_0_1px_rgb(0_0_0/.05),0_1px_2px_rgb(0_0_0/.05)] transition-shadow hover:shadow-[0_0_0_1px_rgb(0_102_204/.35),0_6px_16px_-8px_rgb(0_102_204/.35)] active:cursor-grabbing"
                          >
                            <div className="flex items-start gap-2">
                              <div className="min-w-0 flex-1">
                                <p className="truncate font-semibold">{p.panorama?.nome ?? p.codigo_ibge}</p>
                                <p className="truncate text-xs text-muted-foreground">{p.panorama?.dre ? `DRE ${p.panorama.dre}` : 'Pará'}{p.panorama?.matriculas ? ` · ${fmtInt(p.panorama.matriculas)} alunos` : ''}</p>
                              </div>
                              <GripVertical className="mt-0.5 size-4 shrink-0 text-muted-foreground/50 group-hover:text-muted-foreground" />
                            </div>
                            {p.valor_mensal != null && <p className="mt-2.5 text-[0.95rem] font-bold tabular-nums">{moeda(Number(p.valor_mensal))}<span className="text-xs font-medium text-muted-foreground">/mês</span></p>}
                            {parado >= 14 && <p className="mt-2 text-xs font-semibold text-[var(--h-2)]">Parado há {parado} dias</p>}
                            {etapa.id === 'perdido' && p.motivo_perda && <p className="mt-2 line-clamp-2 text-xs text-muted-foreground">{p.motivo_perda}</p>}
                            {p.proximo_passo && etapa.id !== 'fechado' && etapa.id !== 'perdido' && (
                              <p className={cn('mt-2.5 flex items-start gap-1.5 rounded-xl px-2.5 py-1.5 text-xs', atrasado ? 'bg-[color-mix(in_srgb,var(--h-2)_14%,transparent)] font-semibold text-[color-mix(in_srgb,var(--h-2),black_35%)]' : 'bg-muted text-foreground/80')}>
                                <CalendarClock className="mt-px size-3.5 shrink-0" />
                                <span className="min-w-0">{p.proximo_em && <b className="font-semibold">{dataCurta(p.proximo_em)} · </b>}{p.proximo_passo}</span>
                              </p>
                            )}
                          </button>
                          {etapa.id === 'fechado' && (
                            <Link to={`/dono/mapa?m=${p.codigo_ibge}`} className="mt-1 block px-3 text-xs font-semibold text-primary">Importar como cliente →</Link>
                          )}
                        </li>
                      )
                    })}
                  </ul>
                  {!cartoes.length && <p className="m-auto px-4 py-8 text-center text-xs text-muted-foreground">Arraste um município para cá</p>}
                </section>
              )
            })}
          </div>
        </Entrada>
      )}

      <FormProspeccao key={editando === 'novo' ? 'novo' : editando?.id ?? 'fechado'} item={editando} preIbge={novoIbge} usados={lista.map((p) => p.codigo_ibge)} onFechar={() => { setEditando(null); if (novoIbge) history.replaceState(null, '', '/dono/funil') }} />
    </>
  )
}

const texto = (f: FormData, k: string) => String(f.get(k) ?? '').trim() || null

function FormProspeccao({ item, preIbge, usados, onFechar }: { item: Prospeccao | 'novo' | null; preIbge: string | null; usados: string[]; onFechar: () => void }) {
  const { municipios } = usePara()
  const salvar = useSalvarProspeccao()
  const remover = useRemoverProspeccao()
  const p = item === 'novo' ? null : item
  const [etapa, setEtapa] = useState<Etapa>(p?.etapa ?? 'contato')
  // Só redes que ainda não são clientes nem estão no funil
  const livres = municipios.filter((m) => !m.cliente && !usados.includes(m.codigo_ibge))

  function enviar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const f = new FormData(e.currentTarget)
    const valor = String(f.get('valor') ?? '').replace(/\./g, '').replace(',', '.').trim()
    salvar.mutate({
      id: p?.id,
      ...(p ? {} : { codigo_ibge: String(f.get('codigo_ibge')) }),
      etapa,
      valor_mensal: valor ? Number(valor) : null,
      responsavel: texto(f, 'responsavel'),
      contato: texto(f, 'contato'),
      proximo_passo: texto(f, 'proximo_passo'),
      proximo_em: texto(f, 'proximo_em'),
      motivo_perda: etapa === 'perdido' ? texto(f, 'motivo_perda') : null,
      observacoes: texto(f, 'observacoes'),
    }, { onSuccess: onFechar })
  }

  return (
    <Dialog open={!!item} onOpenChange={(a) => !a && onFechar()}>
      <DialogContent className="max-h-[92svh] overflow-y-auto sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>{p ? p.panorama?.nome ?? 'Negociação' : 'Adicionar ao funil'}</DialogTitle>
          <DialogDescription>{p ? `Atualizado em ${new Date(p.atualizado_em).toLocaleDateString('pt-BR')}` : 'Escolha a rede e registre em que pé está a conversa.'}</DialogDescription>
        </DialogHeader>
        <form onSubmit={enviar} className="grid gap-3.5 sm:grid-cols-2">
          {!p && (
            <Campo rotulo="Município" className="sm:col-span-2" dica={livres.length ? 'Só aparecem redes que ainda não são clientes nem estão no funil.' : 'Carregue o panorama do Pará no mapa para escolher.'}>
              <Seletor name="codigo_ibge" required defaultValue={preIbge && !usados.includes(preIbge) ? preIbge : ''}>
                <option value="" disabled>Escolha…</option>
                {[...livres].sort((a, b) => a.nome.localeCompare(b.nome)).map((m) => <option key={m.codigo_ibge} value={m.codigo_ibge}>{m.nome}{m.matriculas ? ` · ${fmtInt(m.matriculas)} alunos` : ''}</option>)}
              </Seletor>
            </Campo>
          )}
          <Campo rotulo="Etapa">
            <Seletor value={etapa} onChange={(e) => setEtapa(e.target.value as Etapa)}>
              {ETAPAS.map((x) => <option key={x.id} value={x.id}>{x.nome}</option>)}
            </Seletor>
          </Campo>
          <Campo rotulo="Valor mensal estimado (R$)">
            <Input name="valor" inputMode="decimal" placeholder="Ex.: 8.500" defaultValue={p?.valor_mensal != null ? String(p.valor_mensal).replace('.', ',') : ''} />
          </Campo>
          <Campo rotulo="Quem decide na prefeitura">
            <Input name="responsavel" maxLength={120} placeholder="Ex.: Secretária de Educação" defaultValue={p?.responsavel ?? ''} />
          </Campo>
          <Campo rotulo="Telefone ou e-mail">
            <Input name="contato" maxLength={120} defaultValue={p?.contato ?? ''} />
          </Campo>
          {etapa === 'perdido' ? (
            <Campo rotulo="Por que perdemos" className="sm:col-span-2">
              <Input name="motivo_perda" maxLength={200} placeholder="Ex.: preço, concorrente, troca de gestão" defaultValue={p?.motivo_perda ?? ''} />
            </Campo>
          ) : etapa !== 'fechado' && (
            <>
              <Campo rotulo="Próximo passo">
                <Input name="proximo_passo" maxLength={200} placeholder="Ex.: enviar proposta" defaultValue={p?.proximo_passo ?? ''} />
              </Campo>
              <Campo rotulo="Até quando">
                <Input name="proximo_em" type="date" defaultValue={p?.proximo_em ?? ''} />
              </Campo>
            </>
          )}
          <Campo rotulo="Anotações" className="sm:col-span-2">
            <Textarea name="observacoes" rows={3} maxLength={2000} defaultValue={p?.observacoes ?? ''} />
          </Campo>
          {p && <Historico id={p.id} />}
          <div className="sm:col-span-2"><ErroForm>{(salvar.error || remover.error) && mensagemErro(salvar.error ?? remover.error)}</ErroForm></div>
          <DialogFooter className="items-center sm:col-span-2">
            {p && (
              <Button type="button" variant="ghost" className="mr-auto text-destructive hover:bg-destructive/10 hover:text-destructive" disabled={remover.isPending}
                onClick={() => { if (confirm(`Tirar ${p.panorama?.nome ?? 'este município'} do funil?`)) remover.mutate(p.id, { onSuccess: onFechar }) }}>
                <Trash2 /> Tirar do funil
              </Button>
            )}
            <Button type="button" variant="outline" onClick={onFechar}>Cancelar</Button>
            <Button type="submit" disabled={salvar.isPending}>{salvar.isPending ? 'Salvando…' : p ? 'Salvar' : 'Adicionar'}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}

// Linha do tempo da negociação, a partir da auditoria (só o dono lê)
function Historico({ id }: { id: number }) {
  const q = useQuery({
    queryKey: ['funil-historico', id],
    queryFn: async () => {
      const { data, error } = await supabase.from('audit_log').select('id, ocorrido_em, operacao, antes, depois')
        .eq('tabela', 'prospeccoes').eq('registro_id', String(id)).order('ocorrido_em', { ascending: false }).limit(20)
      if (error) throw error
      return data
    },
  })
  const eventos = (q.data ?? []).map((ev) => {
    const antes = ev.antes as { etapa?: Etapa } | null, depois = ev.depois as { etapa?: Etapa } | null
    const texto = ev.operacao === 'INSERT' ? `Entrou no funil em ${ETAPA[depois?.etapa ?? 'contato'].nome}`
      : antes?.etapa !== depois?.etapa ? `${ETAPA[antes!.etapa!].nome} → ${ETAPA[depois!.etapa!].nome}` : 'Dados atualizados'
    return { id: ev.id, quando: new Date(ev.ocorrido_em), texto, cor: depois?.etapa ? ETAPA[depois.etapa].cor : 'var(--muted-foreground)' }
  })
  if (!eventos.length) return null
  return (
    <div className="sm:col-span-2">
      <p className="mb-2 text-[0.6875rem] font-bold tracking-[0.12em] text-muted-foreground uppercase">Histórico</p>
      <ol className="relative ml-1.5 grid gap-2.5 border-l pl-4">
        {eventos.map((e) => (
          <li key={e.id} className="relative text-sm">
            <span className="absolute top-1.5 -left-[1.3rem] size-2.5 rounded-full ring-2 ring-popover" style={{ background: e.cor }} />
            <span className="font-medium">{e.texto}</span>
            <span className="ml-2 text-xs text-muted-foreground">{e.quando.toLocaleDateString('pt-BR', { day: '2-digit', month: 'short' })}, {e.quando.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}</span>
          </li>
        ))}
      </ol>
    </div>
  )
}
