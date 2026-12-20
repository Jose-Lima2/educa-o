import { useQueryClient } from '@tanstack/react-query'
import { CalendarCheck, CalendarClock, CalendarDays, Download, MessageCircle, Plus, School, Search, Trash2, UserRound } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { CabecalhoPagina } from '@/components/carta/cabecalho'
import { Campo, ErroForm, Seletor } from '@/components/carta/campo'
import { Entrada } from '@/components/carta/entrada'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Skeleton } from '@/components/ui/skeleton'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Textarea } from '@/components/ui/textarea'
import { NOME_PAPEL, STATUS, useAndamento, useContatos, useTarefas, whatsapp, type Status, type Tarefa } from '@/lib/comunicacao'
import { useEscolas, useMunicipio } from '@/lib/dados'
import { mensagemErro } from '@/lib/erros'
import { useSessao } from '@/lib/sessao'
import { supabase } from '@/lib/supabase'
import { cn } from '@/lib/utils'

const dataCurta = (d: string) => new Date(d + 'T12:00:00').toLocaleDateString('pt-BR', { day: '2-digit', month: 'short' })
const diasAte = (prazo: string, hoje: string) => Math.round((new Date(prazo + 'T12:00:00').getTime() - new Date(hoje + 'T12:00:00').getTime()) / 864e5)

// Texto do prazo: atrasada, vence hoje/amanhã, em poucos dias ou a data
function rotuloPrazo(t: Tarefa, hoje: string) {
  if (!t.prazo) return null
  const d = diasAte(t.prazo, hoje)
  if (t.status === 'feito') return { texto: `Prazo ${dataCurta(t.prazo)}`, cor: '' }
  if (d < 0) return { texto: `Atrasada há ${-d} ${d === -1 ? 'dia' : 'dias'} · ${dataCurta(t.prazo)}`, cor: 'font-semibold text-[var(--h-2)]' }
  if (d === 0) return { texto: 'Vence hoje', cor: 'font-semibold text-[var(--h-2)]' }
  if (d === 1) return { texto: 'Vence amanhã', cor: 'font-semibold text-primary' }
  if (d <= 3) return { texto: `Vence em ${d} dias · ${dataCurta(t.prazo)}`, cor: 'font-semibold text-primary' }
  return { texto: `Até ${dataCurta(t.prazo)}`, cor: '' }
}

// Plano de ação: encaminhamentos das reuniões e visitas, com responsável e prazo
export default function PlanoAcao() {
  const { claims, sessao } = useSessao()
  const eu = sessao?.user.id
  const tarefas = useTarefas()
  const contatos = useContatos().data ?? []
  const escolas = useEscolas().data ?? []
  const andamento = useAndamento()
  const [filtro, setFiltro] = useState<'todas' | 'minhas'>('todas')
  const [escolaFiltro, setEscolaFiltro] = useState('')
  const [respFiltro, setRespFiltro] = useState('')
  const [busca, setBusca] = useState('')
  const [modo, setModo] = useState<'quadro' | 'lista'>('quadro')
  const [sobre, setSobre] = useState<Status | null>(null)
  // ?agenda=<id>&titulo=… vem do detalhe de uma reunião: abre a tarefa já ligada a ela
  const [daReuniao] = useState(() => { const p = new URLSearchParams(location.search); return p.get('agenda') ? { id: p.get('agenda')!, titulo: p.get('titulo') ?? '' } : null })
  const [editando, setEditando] = useState<Tarefa | 'nova' | null>(daReuniao ? 'nova' : null)
  const [hoje] = useState(() => new Date().toISOString().slice(0, 10))
  const nome = new Map(contatos.map((c) => [c.user_id, c.nome ?? c.email ?? 'Sem nome']))
  const escola = new Map(escolas.map((e) => [e.id, e.nome]))
  const podeCriar = !!claims?.papel && claims.papel !== 'secretario'
  const termo = busca.trim().toLocaleLowerCase('pt-BR')
  const lista = (tarefas.data ?? []).filter((t) => (filtro === 'todas' || t.responsavel_id === eu) && (!escolaFiltro || t.escola_id === escolaFiltro)
    && (!respFiltro || t.responsavel_id === respFiltro) && (!termo || `${t.titulo} ${t.descricao ?? ''}`.toLocaleLowerCase('pt-BR').includes(termo)))
  const responsaveis = [...new Set((tarefas.data ?? []).map((t) => t.responsavel_id).filter(Boolean) as string[])]
  const telefone = new Map(contatos.map((c) => [c.user_id, c.telefone]))
  const cobrar = (t: Tarefa) => {
    const tel = t.responsavel_id ? telefone.get(t.responsavel_id) : null
    if (!tel || t.status === 'feito' || !podeCriar || t.responsavel_id === eu) return null
    const quem = nome.get(t.responsavel_id!)?.split(' ')[0]
    return whatsapp(tel, `Olá${quem ? `, ${quem}` : ''}! Como está a tarefa "${t.titulo}"${t.prazo ? `, com prazo em ${dataCurta(t.prazo)}` : ''}? Atualize o andamento no painel, por favor.`)
  }
  const atrasadas = lista.filter((t) => t.status !== 'feito' && t.prazo && t.prazo < hoje).length
  const abertas = lista.filter((t) => t.status !== 'feito').length
  const feitas = lista.filter((t) => t.status === 'feito').length
  const comPrazo = lista.filter((t) => t.prazo && (t.status === 'feito' || t.prazo < hoje))
  // concluída "no prazo" = foi marcada como feita até o dia do prazo
  const noPrazo = comPrazo.filter((t) => t.status === 'feito' && t.atualizado_em.slice(0, 10) <= t.prazo!).length
  const escolasComTarefa = [...new Set((tarefas.data ?? []).map((t) => t.escola_id).filter(Boolean) as string[])]
  const podeMover = (t: Tarefa) => podeCriar || t.responsavel_id === eu

  return (
    <>
      <CabecalhoPagina
        titulo="Plano de ação"
        descricao={atrasadas ? `${atrasadas} ${atrasadas > 1 ? 'encaminhamentos atrasados' : 'encaminhamento atrasado'}. Cobre os responsáveis ou ajuste o prazo.` : 'Encaminhamentos das reuniões e visitas às escolas, com responsável e prazo.'}
        filtros={<>
          <Tabs value={filtro} onValueChange={(v) => setFiltro(v as typeof filtro)}>
            <TabsList><TabsTrigger value="todas">Todas</TabsTrigger><TabsTrigger value="minhas">Minhas</TabsTrigger></TabsList>
          </Tabs>
          {podeCriar && <Button className="h-10 px-5" onClick={() => setEditando('nova')}><Plus /> Nova tarefa</Button>}
        </>}
      />
      {(tarefas.data?.length ?? 0) > 0 && (
        <>
          <dl className="cartao mb-4 grid grid-cols-2 overflow-hidden lg:grid-cols-4 [&>div]:px-5 [&>div]:py-4 sm:[&>div]:px-6 [&>div:nth-child(odd)]:border-r [&>div:nth-child(-n+2)]:border-b lg:[&>div]:border-b-0 lg:[&>div:not(:last-child)]:border-r">
            <div><dt className="text-[0.6875rem] font-bold tracking-[0.12em] text-muted-foreground uppercase">Em aberto</dt><dd className="mt-1.5 text-2xl font-bold tabular-nums">{abertas}</dd></div>
            <div><dt className="text-[0.6875rem] font-bold tracking-[0.12em] text-muted-foreground uppercase">Atrasadas</dt><dd className={cn('mt-1.5 text-2xl font-bold tabular-nums', atrasadas > 0 && 'text-[var(--h-2)]')}>{atrasadas}</dd></div>
            <div><dt className="text-[0.6875rem] font-bold tracking-[0.12em] text-muted-foreground uppercase">Concluídas</dt><dd className="mt-1.5 text-2xl font-bold tabular-nums">{feitas}</dd></div>
            <div><dt className="text-[0.6875rem] font-bold tracking-[0.12em] text-muted-foreground uppercase">Entregues no prazo</dt><dd className="mt-1.5 text-2xl font-bold tabular-nums">{comPrazo.length ? `${Math.round((noPrazo / comPrazo.length) * 100)}%` : '—'}</dd></div>
          </dl>
          <div className="mb-4 flex flex-wrap items-center gap-2">
            <label className="relative block w-full sm:w-60">
              <Search className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="Buscar tarefa" className="pl-10" aria-label="Buscar tarefa" />
            </label>
            {escolasComTarefa.length > 1 && (
              <Seletor aria-label="Filtrar por escola" value={escolaFiltro} onChange={(e) => setEscolaFiltro(e.target.value)} className="w-full sm:w-64">
                <option value="">Todas as escolas</option>
                {escolas.filter((e) => escolasComTarefa.includes(e.id)).map((e) => <option key={e.id} value={e.id}>{e.nome}</option>)}
              </Seletor>
            )}
            {responsaveis.length > 1 && (
              <Seletor aria-label="Filtrar por responsável" value={respFiltro} onChange={(e) => setRespFiltro(e.target.value)} className="w-full sm:w-56">
                <option value="">Todos os responsáveis</option>
                {responsaveis.map((id) => <option key={id} value={id}>{nome.get(id) ?? 'Sem nome'}</option>)}
              </Seletor>
            )}
            <Tabs value={modo} onValueChange={(v) => setModo(v as typeof modo)} className="sm:ml-auto">
              <TabsList><TabsTrigger value="quadro">Quadro</TabsTrigger><TabsTrigger value="lista">Lista</TabsTrigger></TabsList>
            </Tabs>
            <Button variant="outline" className="h-10" onClick={() => exportar(lista, nome, escola)}><Download /> Planilha</Button>
          </div>
        </>
      )}
      {tarefas.isLoading ? <Skeleton className="h-80 rounded-[24px]" /> : modo === 'lista' ? (
        <div className="cartao overflow-x-auto">
          <table className="w-full min-w-[40rem] text-sm">
            <thead>
              <tr className="border-b text-left text-xs text-muted-foreground [&>th]:px-4 [&>th]:py-3 [&>th]:font-semibold">
                <th>Tarefa</th><th>Responsável</th><th>Prazo</th><th>Andamento</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {[...lista].sort((a, b) => Number(a.status === 'feito') - Number(b.status === 'feito') || (a.prazo ?? '9').localeCompare(b.prazo ?? '9')).map((t) => {
                const p = rotuloPrazo(t, hoje)
                const link = cobrar(t)
                return (
                  <tr key={t.id} className="[&>td]:px-4 [&>td]:py-3 [&>td]:align-top">
                    <td>
                      <button type="button" disabled={!podeCriar} onClick={() => setEditando(t)} className={cn('text-left font-semibold disabled:cursor-default', t.status === 'feito' && 'text-muted-foreground line-through decoration-muted-foreground/40')}>{t.titulo}</button>
                      {t.escola_id && <p className="text-xs text-muted-foreground">{escola.get(t.escola_id)}</p>}
                    </td>
                    <td className="text-muted-foreground">
                      {t.responsavel_id ? nome.get(t.responsavel_id) ?? '—' : '—'}
                      {link && <a href={link} target="_blank" rel="noreferrer" className="ml-2 inline-flex items-center gap-1 text-xs font-semibold text-primary"><MessageCircle className="size-3.5" />Cobrar</a>}
                    </td>
                    <td className={cn('whitespace-nowrap text-xs', p?.cor || 'text-muted-foreground')}>{p?.texto ?? '—'}</td>
                    <td>
                      {(t.responsavel_id === eu || podeCriar) ? (
                        <Seletor aria-label={`Andamento de ${t.titulo}`} value={t.status} disabled={andamento.isPending} onChange={(e) => andamento.mutate({ id: t.id, status: e.target.value as Status })} className="h-8 w-36 text-xs">
                          {Object.entries(STATUS).map(([k, v]) => <option key={k} value={k}>{v.nome}</option>)}
                        </Seletor>
                      ) : <span className="inline-flex items-center gap-1.5 text-xs"><span className="size-2 rounded-full" style={{ background: STATUS[t.status]?.cor }} />{STATUS[t.status]?.nome}</span>}
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
          {!lista.length && <p className="p-5 text-sm text-muted-foreground">Nenhuma tarefa encontrada.</p>}
        </div>
      ) : (
        <Entrada className="grid grid-cols-1 items-start gap-4 lg:grid-cols-3">
          {(Object.keys(STATUS) as Status[]).map((st) => {
            const col = lista.filter((t) => t.status === st)
            return (
              <section key={st} aria-label={STATUS[st]!.nome}
                onDragOver={(e) => { e.preventDefault(); setSobre(st) }}
                onDragLeave={() => setSobre(null)}
                onDrop={(e) => { e.preventDefault(); setSobre(null); const id = e.dataTransfer.getData('text/plain'); const t = lista.find((x) => x.id === id); if (t && t.status !== st) andamento.mutate({ id, status: st }) }}
                className={cn('rounded-[24px] bg-[#f0f0f3] p-3 transition-shadow', sobre === st && 'ring-2 ring-primary/40')}>
                <h2 className="flex items-center gap-2 px-2 pt-1 pb-3 text-sm font-bold">
                  <span className="size-2 rounded-full" style={{ background: STATUS[st]!.cor }} />{STATUS[st]!.nome}
                  <span className="rounded-full bg-card px-2 text-xs text-muted-foreground tabular-nums">{col.length}</span>
                </h2>
                <ol className="grid gap-2">
                  {col.map((t) => {
                    const atrasada = st !== 'feito' && !!t.prazo && t.prazo < hoje
                    const minha = t.responsavel_id === eu
                    const p = rotuloPrazo(t, hoje)
                    const link = cobrar(t)
                    return (
                      <li key={t.id} draggable={podeMover(t)} onDragStart={(e) => e.dataTransfer.setData('text/plain', t.id)}
                        className={cn('rounded-2xl bg-card p-4 shadow-[0_1px_2px_rgb(0_0_0/0.06)]', podeMover(t) && 'cursor-grab active:cursor-grabbing', atrasada && 'ring-1 ring-[var(--h-2)]/50')}>
                        <button type="button" disabled={!podeCriar} onClick={() => setEditando(t)} className="block w-full text-left text-sm font-semibold disabled:cursor-default">{t.titulo}</button>
                        {t.descricao && <p className="mt-1 line-clamp-2 text-xs text-muted-foreground">{t.descricao}</p>}
                        <div className="mt-2.5 grid gap-1 text-xs text-muted-foreground">
                          {t.responsavel_id && <span className="flex items-center gap-1.5"><UserRound className="size-3.5" />{nome.get(t.responsavel_id) ?? 'Responsável'}{minha && ' (você)'}</span>}
                          {t.reuniao && <span className="flex items-center gap-1.5"><CalendarDays className="size-3.5" /><span className="truncate">Reunião: {t.reuniao.titulo}</span></span>}
                          {t.escola_id && <span className="flex items-center gap-1.5"><School className="size-3.5" /><span className="truncate">{escola.get(t.escola_id) ?? 'Escola'}</span></span>}
                          {p && <span className={cn('flex items-center gap-1.5', p.cor)}><CalendarClock className="size-3.5" />{p.texto}</span>}
                          {st === 'feito' && <span className="flex items-center gap-1.5"><CalendarCheck className="size-3.5" />Concluída em {dataCurta(t.atualizado_em.slice(0, 10))}</span>}
                        </div>
                        {link && <a href={link} target="_blank" rel="noreferrer" className="mt-2.5 inline-flex items-center gap-1.5 text-xs font-semibold text-primary"><MessageCircle className="size-3.5" />Cobrar no WhatsApp</a>}
                        {(minha || podeCriar) && (
                          <Seletor aria-label={`Andamento de ${t.titulo}`} value={t.status} disabled={andamento.isPending}
                            onChange={(e) => andamento.mutate({ id: t.id, status: e.target.value as Status })} className="mt-3 h-8 text-xs">
                            {Object.entries(STATUS).map(([k, v]) => <option key={k} value={k}>{v.nome}</option>)}
                          </Seletor>
                        )}
                      </li>
                    )
                  })}
                  {!col.length && <li className="px-2 pb-2 text-xs text-muted-foreground">Nada aqui.</li>}
                </ol>
              </section>
            )
          })}
        </Entrada>
      )}
      {editando && <FormTarefa tarefa={editando === 'nova' ? null : editando} reuniao={editando === 'nova' ? daReuniao : null}
        onFechar={() => { setEditando(null); if (daReuniao) history.replaceState(null, '', location.pathname) }} />}
    </>
  )
}

function FormTarefa({ tarefa: t, reuniao, onFechar }: { tarefa: Tarefa | null; reuniao: { id: string; titulo: string } | null; onFechar: () => void }) {
  const { claims } = useSessao()
  const m = useMunicipio().data?.id
  const contatos = useContatos().data ?? []
  const escolas = useEscolas().data ?? []
  const qc = useQueryClient()
  const [erro, setErro] = useState<string | null>(null)
  const [salvando, setSalvando] = useState(false)
  const diretor = claims?.papel === 'diretor'

  async function salvar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const f = new FormData(e.currentTarget)
    const texto = (k: string) => String(f.get(k) ?? '').trim() || null
    const linha = {
      titulo: String(f.get('titulo')).trim(), descricao: texto('descricao'), prazo: texto('prazo'),
      responsavel_id: texto('responsavel_id'),
      escola_id: diretor ? claims!.escolaId! : texto('escola_id'),
      segmento: claims?.papel === 'coordenador' ? claims.segmento! : t?.segmento ?? null,
      ...(reuniao && { agenda_id: reuniao.id }),
    }
    setSalvando(true)
    const { error } = t
      ? await supabase.from('tarefas').update(linha).eq('id', t.id)
      : await supabase.from('tarefas').insert({ ...linha, municipio_id: m! })
    setSalvando(false)
    if (error) return setErro(mensagemErro(error))
    await qc.invalidateQueries({ queryKey: ['tarefas'] })
    onFechar()
  }

  async function apagar() {
    if (!t || !window.confirm('Apagar esta tarefa?')) return
    const { error } = await supabase.from('tarefas').delete().eq('id', t.id)
    if (error) return setErro(mensagemErro(error))
    await qc.invalidateQueries({ queryKey: ['tarefas'] })
    onFechar()
  }

  return (
    <Dialog open onOpenChange={(a) => !a && onFechar()}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{t ? 'Editar tarefa' : 'Nova tarefa'}</DialogTitle>
          <DialogDescription>{reuniao ? `Encaminhamento da reunião “${reuniao.titulo}”.` : 'O responsável vê a tarefa no painel dele e atualiza o andamento.'}</DialogDescription>
        </DialogHeader>
        <form onSubmit={salvar} className="grid gap-3 sm:grid-cols-2">
          <Campo rotulo="O que precisa ser feito" className="sm:col-span-2"><Input name="titulo" required minLength={3} maxLength={200} defaultValue={t?.titulo ?? ''} autoFocus placeholder="Ex.: Enviar plano de recomposição do 2º ano" /></Campo>
          <Campo rotulo="Responsável">
            <Seletor name="responsavel_id" defaultValue={t?.responsavel_id ?? ''}>
              <option value="">Sem responsável</option>
              {contatos.map((c) => <option key={c.user_id} value={c.user_id}>{c.nome ?? c.email} · {NOME_PAPEL[c.papel] ?? c.papel}</option>)}
            </Seletor>
          </Campo>
          <Campo rotulo="Prazo"><Input name="prazo" type="date" defaultValue={t?.prazo ?? ''} /></Campo>
          {!diretor && (
            <Campo rotulo="Escola" className="sm:col-span-2">
              <Seletor name="escola_id" defaultValue={t?.escola_id ?? ''}>
                <option value="">Toda a rede</option>
                {escolas.map((e) => <option key={e.id} value={e.id}>{e.nome}</option>)}
              </Seletor>
            </Campo>
          )}
          <Campo rotulo="Detalhes" className="sm:col-span-2"><Textarea name="descricao" rows={3} maxLength={3000} defaultValue={t?.descricao ?? ''} placeholder="Combinado na reunião, materiais, critérios de entrega…" /></Campo>
          <div className="sm:col-span-2"><ErroForm>{erro}</ErroForm></div>
          <DialogFooter className="sm:col-span-2">
            {t && <Button type="button" variant="ghost" className="mr-auto text-[var(--h-2)]" onClick={apagar}><Trash2 /> Apagar</Button>}
            <Button type="button" variant="outline" onClick={onFechar}>Cancelar</Button>
            <Button type="submit" disabled={salvando || !m}>{salvando ? 'Salvando…' : t ? 'Salvar' : 'Criar tarefa'}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}

function exportar(lista: Tarefa[], nome: Map<string, string>, escola: Map<string, string>) {
  const cab = ['Tarefa', 'Responsável', 'Escola', 'Prazo', 'Andamento', 'Reunião', 'Detalhes']
  const corpo = lista.map((t) => [t.titulo, t.responsavel_id ? nome.get(t.responsavel_id) ?? '' : '', t.escola_id ? escola.get(t.escola_id) ?? '' : 'Toda a rede',
    t.prazo ? new Date(t.prazo + 'T12:00:00').toLocaleDateString('pt-BR') : '', STATUS[t.status]?.nome ?? t.status, t.reuniao?.titulo ?? '', t.descricao ?? ''])
  const csv = '\ufeff' + [cab, ...corpo].map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(';')).join('\n')
  const a = document.createElement('a')
  a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }))
  a.download = 'plano-de-acao.csv'
  a.click()
  URL.revokeObjectURL(a.href)
}
