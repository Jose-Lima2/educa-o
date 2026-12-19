import { useQueryClient } from '@tanstack/react-query'
import { CalendarClock, CalendarDays, Plus, School, Trash2, UserRound } from 'lucide-react'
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
import { NOME_PAPEL, STATUS, useAndamento, useContatos, useTarefas, type Status, type Tarefa } from '@/lib/comunicacao'
import { useEscolas, useMunicipio } from '@/lib/dados'
import { mensagemErro } from '@/lib/erros'
import { useSessao } from '@/lib/sessao'
import { supabase } from '@/lib/supabase'
import { cn } from '@/lib/utils'

const dataCurta = (d: string) => new Date(d + 'T12:00:00').toLocaleDateString('pt-BR', { day: '2-digit', month: 'short' })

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
  const [sobre, setSobre] = useState<Status | null>(null)
  // ?agenda=<id>&titulo=… vem do detalhe de uma reunião: abre a tarefa já ligada a ela
  const [daReuniao] = useState(() => { const p = new URLSearchParams(location.search); return p.get('agenda') ? { id: p.get('agenda')!, titulo: p.get('titulo') ?? '' } : null })
  const [editando, setEditando] = useState<Tarefa | 'nova' | null>(daReuniao ? 'nova' : null)
  const [hoje] = useState(() => new Date().toISOString().slice(0, 10))
  const nome = new Map(contatos.map((c) => [c.user_id, c.nome ?? c.email ?? 'Sem nome']))
  const escola = new Map(escolas.map((e) => [e.id, e.nome]))
  const podeCriar = !!claims?.papel && claims.papel !== 'secretario'
  const lista = (tarefas.data ?? []).filter((t) => (filtro === 'todas' || t.responsavel_id === eu) && (!escolaFiltro || t.escola_id === escolaFiltro))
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
          {escolasComTarefa.length > 1 && (
            <Seletor aria-label="Filtrar por escola" value={escolaFiltro} onChange={(e) => setEscolaFiltro(e.target.value)} className="mb-4 w-full sm:w-80">
              <option value="">Todas as escolas</option>
              {escolas.filter((e) => escolasComTarefa.includes(e.id)).map((e) => <option key={e.id} value={e.id}>{e.nome}</option>)}
            </Seletor>
          )}
        </>
      )}
      {tarefas.isLoading ? <Skeleton className="h-80 rounded-[24px]" /> : (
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
                    return (
                      <li key={t.id} draggable={podeMover(t)} onDragStart={(e) => e.dataTransfer.setData('text/plain', t.id)}
                        className={cn('rounded-2xl bg-card p-4 shadow-[0_1px_2px_rgb(0_0_0/0.06)]', podeMover(t) && 'cursor-grab active:cursor-grabbing', atrasada && 'ring-1 ring-[var(--h-2)]/50')}>
                        <button type="button" disabled={!podeCriar} onClick={() => setEditando(t)} className="block w-full text-left text-sm font-semibold disabled:cursor-default">{t.titulo}</button>
                        {t.descricao && <p className="mt-1 line-clamp-2 text-xs text-muted-foreground">{t.descricao}</p>}
                        <div className="mt-2.5 grid gap-1 text-xs text-muted-foreground">
                          {t.responsavel_id && <span className="flex items-center gap-1.5"><UserRound className="size-3.5" />{nome.get(t.responsavel_id) ?? 'Responsável'}{minha && ' (você)'}</span>}
                          {t.reuniao && <span className="flex items-center gap-1.5"><CalendarDays className="size-3.5" /><span className="truncate">Reunião: {t.reuniao.titulo}</span></span>}
                          {t.escola_id && <span className="flex items-center gap-1.5"><School className="size-3.5" /><span className="truncate">{escola.get(t.escola_id) ?? 'Escola'}</span></span>}
                          {t.prazo && <span className={cn('flex items-center gap-1.5', atrasada && 'font-semibold text-[var(--h-2)]')}><CalendarClock className="size-3.5" />{atrasada ? 'Atrasada · ' : 'Até '}{dataCurta(t.prazo)}</span>}
                        </div>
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
