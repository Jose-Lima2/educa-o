import { useQuery, useQueryClient } from '@tanstack/react-query'
import { CalendarClock, ClipboardList, Pencil, Plus, School, Trash2 } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Skeleton } from '@/components/ui/skeleton'
import { Textarea } from '@/components/ui/textarea'
import { PUBLICO } from '@/lib/comunicacao'
import { useEscolas, useMunicipio } from '@/lib/dados'
import type { Tables } from '@/lib/database.types'
import { mensagemErro } from '@/lib/erros'
import { useSessao } from '@/lib/sessao'
import { supabase } from '@/lib/supabase'
import { cn } from '@/lib/utils'
import { Campo, ErroForm, Seletor } from './campo'
import { Vazio } from './painel'

type Orientacao = Tables<'selo_orientacoes'>
const SITUACAO: Record<string, { nome: string; cor: string }> = {
  pendente: { nome: 'A fazer', cor: '#8e8e93' },
  andamento: { nome: 'Em andamento', cor: '#0066cc' },
  feito: { nome: 'Feito', cor: '#30a46c' },
}
const dataCurta = (d: string) => new Date(d + 'T12:00:00').toLocaleDateString('pt-BR', { day: '2-digit', month: 'short' })

// O que a rede precisa fazer ou melhorar para o selo: a gestão escreve, escolas e coordenação acompanham
export function OrientacoesSelo() {
  const { claims } = useSessao()
  const m = useMunicipio().data?.id
  const escolas = useEscolas().data ?? []
  const qc = useQueryClient()
  const [ano] = useState(() => new Date().getFullYear())
  const [hoje] = useState(() => new Date().toISOString().slice(0, 10))
  const [form, setForm] = useState<Orientacao | 'nova' | null>(null)
  const gere = claims?.papel === 'gerente' || claims?.papel === 'dono'
  const q = useQuery({
    queryKey: ['selo-orientacoes', m, ano],
    enabled: !!m,
    queryFn: async () => {
      const { data, error } = await supabase.from('selo_orientacoes').select('*').eq('municipio_id', m!).eq('ano', ano)
        .order('status').order('prazo', { nullsFirst: false })
      if (error) throw error
      return data
    },
  })
  const lista = q.data ?? []
  const feitas = lista.filter((o) => o.status === 'feito').length
  const escola = new Map(escolas.map((e) => [e.id, e.nome]))

  async function mudar(o: Orientacao, status: string) {
    await supabase.from('selo_orientacoes').update({ status }).eq('id', o.id)
    await qc.invalidateQueries({ queryKey: ['selo-orientacoes'] })
  }

  return (
    <section className="cartao mt-5 overflow-hidden">
      <header className="flex flex-wrap items-start gap-3 px-6 pt-5 pb-4">
        <span className="grid size-10 shrink-0 place-items-center rounded-full bg-[#e8f2fd] text-primary"><ClipboardList className="size-5" /></span>
        <div className="min-w-0 flex-1">
          <h2 className="text-[1.0625rem] font-bold tracking-[-0.02em]">O que fazer para o selo {ano}</h2>
          <p className="text-sm text-muted-foreground">{gere ? 'Oriente escolas e coordenação sobre o que precisa ser feito ou melhorado. Cada um vê o que é para si.' : 'Orientações da gestão da rede para conquistar o selo.'}</p>
        </div>
        {gere && <Button onClick={() => setForm('nova')}><Plus /> Nova orientação</Button>}
      </header>
      {lista.length > 0 && (
        <div className="px-6 pb-4">
          <div className="h-1.5 overflow-hidden rounded-full bg-muted" aria-hidden><div className="h-full rounded-full bg-[#30a46c]" style={{ width: `${(feitas / lista.length) * 100}%` }} /></div>
          <p className="mt-1.5 text-xs text-muted-foreground"><b className="text-foreground">{feitas}</b> de {lista.length} concluídas</p>
        </div>
      )}
      <div className="border-t">
        {q.isLoading ? <Skeleton className="m-6 h-24" /> : !lista.length ? (
          <div className="p-6"><Vazio titulo="Nenhuma orientação ainda">{gere ? 'Escreva o que as escolas e a coordenação precisam fazer: participação na avaliação, leitura no 2º ano, formação dos professores…' : 'Quando a gestão registrar orientações, elas aparecem aqui.'}</Vazio></div>
        ) : (
          <ol className="divide-y">
            {lista.map((o) => {
              const atrasada = o.status !== 'feito' && !!o.prazo && o.prazo < hoje
              return (
                <li key={o.id} className="flex flex-wrap items-start gap-x-4 gap-y-2 px-6 py-4">
                  <span className="mt-1.5 size-2.5 shrink-0 rounded-full" style={{ background: SITUACAO[o.status]?.cor }} />
                  <div className="min-w-0 flex-1 basis-60">
                    <p className={cn('font-semibold', o.status === 'feito' && 'text-muted-foreground line-through decoration-muted-foreground/40')}>{o.titulo}</p>
                    {o.descricao && <p className="mt-1 text-sm whitespace-pre-line text-muted-foreground">{o.descricao}</p>}
                    <p className="mt-1.5 flex flex-wrap gap-x-3 gap-y-1 text-xs text-muted-foreground">
                      <span className="inline-flex items-center gap-1"><School className="size-3.5" />{o.escola_id ? escola.get(o.escola_id) ?? 'Uma escola' : 'Toda a rede'} · {PUBLICO[o.publico]?.toLowerCase()}</span>
                      {o.prazo && <span className={cn('inline-flex items-center gap-1', atrasada && 'font-semibold text-[var(--h-2)]')}><CalendarClock className="size-3.5" />{atrasada ? 'Atrasada · ' : 'Até '}{dataCurta(o.prazo)}</span>}
                    </p>
                  </div>
                  {gere ? (
                    <div className="flex items-center gap-1">
                      <Seletor aria-label={`Situação de ${o.titulo}`} value={o.status} onChange={(e) => mudar(o, e.target.value)} className="h-8 w-36 text-xs">
                        {Object.entries(SITUACAO).map(([k, v]) => <option key={k} value={k}>{v.nome}</option>)}
                      </Seletor>
                      <Button size="icon" variant="ghost" aria-label={`Editar ${o.titulo}`} onClick={() => setForm(o)}><Pencil /></Button>
                    </div>
                  ) : (
                    <span className="rounded-full px-2.5 py-1 text-xs font-semibold" style={{ background: `color-mix(in srgb, ${SITUACAO[o.status]?.cor} 15%, white)`, color: SITUACAO[o.status]?.cor }}>{SITUACAO[o.status]?.nome}</span>
                  )}
                </li>
              )
            })}
          </ol>
        )}
      </div>
      {form && <FormOrientacao item={form === 'nova' ? null : form} ano={ano} onFechar={() => setForm(null)} />}
    </section>
  )
}

function FormOrientacao({ item: o, ano, onFechar }: { item: Orientacao | null; ano: number; onFechar: () => void }) {
  const m = useMunicipio().data?.id
  const escolas = useEscolas().data ?? []
  const qc = useQueryClient()
  const [erro, setErro] = useState<string | null>(null)
  const [salvando, setSalvando] = useState(false)

  async function salvar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const f = new FormData(e.currentTarget)
    const texto = (k: string) => String(f.get(k) ?? '').trim() || null
    const linha = { titulo: String(f.get('titulo')).trim(), descricao: texto('descricao'), escola_id: texto('escola_id'), publico: String(f.get('publico')), prazo: texto('prazo') }
    setSalvando(true)
    const { error } = o
      ? await supabase.from('selo_orientacoes').update(linha).eq('id', o.id)
      : await supabase.from('selo_orientacoes').insert({ ...linha, ano, municipio_id: m! })
    setSalvando(false)
    if (error) return setErro(mensagemErro(error))
    await qc.invalidateQueries({ queryKey: ['selo-orientacoes'] })
    onFechar()
  }

  async function apagar() {
    if (!o || !window.confirm('Apagar esta orientação?')) return
    const { error } = await supabase.from('selo_orientacoes').delete().eq('id', o.id)
    if (error) return setErro(mensagemErro(error))
    await qc.invalidateQueries({ queryKey: ['selo-orientacoes'] })
    onFechar()
  }

  return (
    <Dialog open onOpenChange={(a) => !a && onFechar()}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{o ? 'Editar orientação' : 'Nova orientação'}</DialogTitle>
          <DialogDescription>Aparece na página do Selo de quem você escolher.</DialogDescription>
        </DialogHeader>
        <form onSubmit={salvar} className="grid gap-3 sm:grid-cols-2">
          <Campo rotulo="O que deve ser feito ou melhorado" className="sm:col-span-2">
            <Input name="titulo" required minLength={3} maxLength={160} defaultValue={o?.titulo ?? ''} autoFocus placeholder="Ex.: Garantir 95% de participação na avaliação" />
          </Campo>
          <Campo rotulo="Escola">
            <Seletor name="escola_id" defaultValue={o?.escola_id ?? ''}>
              <option value="">Toda a rede</option>
              {escolas.map((e) => <option key={e.id} value={e.id}>{e.nome}</option>)}
            </Seletor>
          </Campo>
          <Campo rotulo="Quem vê">
            <Seletor name="publico" defaultValue={o?.publico ?? 'todos'}>
              {Object.entries(PUBLICO).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </Seletor>
          </Campo>
          <Campo rotulo="Prazo"><Input name="prazo" type="date" defaultValue={o?.prazo ?? ''} /></Campo>
          <Campo rotulo="Detalhes e como fazer" className="sm:col-span-2">
            <Textarea name="descricao" rows={4} maxLength={3000} defaultValue={o?.descricao ?? ''} placeholder="O que melhorar, onde a rede está hoje, ações sugeridas, materiais…" />
          </Campo>
          <div className="sm:col-span-2"><ErroForm>{erro}</ErroForm></div>
          <DialogFooter className="sm:col-span-2">
            {o && <Button type="button" variant="ghost" className="mr-auto text-[var(--h-2)]" onClick={apagar}><Trash2 /> Apagar</Button>}
            <Button type="button" variant="outline" onClick={onFechar}>Cancelar</Button>
            <Button type="submit" disabled={salvando || !m}>{salvando ? 'Salvando…' : o ? 'Salvar' : 'Publicar orientação'}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
