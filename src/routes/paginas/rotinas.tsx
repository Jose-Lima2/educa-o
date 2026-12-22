import { useQuery, useQueryClient } from '@tanstack/react-query'
import { ChevronLeft, ChevronRight, Copy, MessageCircle, Plus, Trash2 } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { diaIso } from '@/components/carta/agenda'
import { CabecalhoPagina } from '@/components/carta/cabecalho'
import { Campo, ErroForm, Seletor } from '@/components/carta/campo'
import { Painel } from '@/components/carta/painel'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import type { Tables } from '@/lib/database.types'
import { cn } from '@/lib/utils'
import { useMunicipio } from '@/lib/dados'
import { mensagemErro } from '@/lib/erros'
import { podeGerir } from '@/lib/permissoes'
import { useSessao } from '@/lib/sessao'
import { supabase, type Segmento } from '@/lib/supabase'

const DIAS = ['Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta']
const segundaDe = (d: Date) => { const s = new Date(d); s.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return s }
const somaDias = (d: Date, n: number) => { const s = new Date(d); s.setDate(d.getDate() + n); return s }
type Bloco = Tables<'rotinas'>
// Atividades frequentes da rotina de alfabetização, para preencher com um toque
const SUGESTOES = ['Leitura deleite', 'Consciência fonológica', 'Leitura compartilhada', 'Produção de texto', 'Ditado', 'Cálculo mental', 'Roda de conversa']
const curta = (d: Date) => d.toLocaleDateString('pt-BR', { day: 'numeric', month: 'short' }).replace('.', '')

// Rotina pedagógica de referência, semana a semana, mantida pela coordenação
export default function Rotinas({ segmento = 'anos_iniciais' }: { segmento?: Segmento }) {
  const { claims } = useSessao()
  const m = useMunicipio().data?.id
  const qc = useQueryClient()
  const [semana, setSemana] = useState(() => segundaDe(new Date()))
  const [form, setForm] = useState<{ dia: number; bloco?: Bloco } | null>(null)
  const [sugestao, setSugestao] = useState('')
  const [hoje] = useState(() => diaIso(new Date()))
  const [erro, setErro] = useState<string | null>(null)
  const [salvando, setSalvando] = useState(false) // evita gravar duas vezes no clique duplo
  const gere = podeGerir(claims, segmento)
  const chave = ['rotinas', m, segmento, diaIso(semana)]

  const blocos = useQuery({
    queryKey: chave,
    enabled: !!m,
    queryFn: async () => {
      const { data, error } = await supabase.from('rotinas').select('*').eq('municipio_id', m!).eq('segmento', segmento).eq('semana', diaIso(semana)).order('horario')
      if (error) throw error
      return data
    },
  })

  async function salvar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const f = new FormData(e.currentTarget)
    const linha = {
      dia: Number(f.get('dia')), horario: String(f.get('horario') || '') || null, ano_escolar: String(f.get('ano_escolar') || '') || null,
      titulo: String(f.get('titulo')).trim(), descricao: String(f.get('descricao') || '').trim() || null,
    }
    setSalvando(true)
    const r = form?.bloco
      ? await supabase.from('rotinas').update(linha).eq('id', form.bloco.id)
      : await supabase.from('rotinas').insert({ ...linha, municipio_id: m!, segmento, semana: diaIso(semana) })
    setSalvando(false)
    if (r.error) return setErro(mensagemErro(r.error))
    setForm(null)
    await qc.invalidateQueries({ queryKey: chave })
  }

  async function copiarAnterior() {
    if (salvando) return
    setSalvando(true)
    try { await copiar() } finally { setSalvando(false) }
  }
  async function copiar() {
    const { data, error } = await supabase.from('rotinas').select('dia, horario, ano_escolar, titulo, descricao').eq('municipio_id', m!).eq('segmento', segmento).eq('semana', diaIso(somaDias(semana, -7)))
    if (error || !data.length) return setErro(error ? mensagemErro(error) : 'A semana anterior não tem rotina para copiar.')
    const r = await supabase.from('rotinas').insert(data.map((b) => ({ ...b, municipio_id: m!, segmento, semana: diaIso(semana) })))
    if (r.error) return setErro(mensagemErro(r.error))
    setErro(null)
    await qc.invalidateQueries({ queryKey: chave })
  }

  async function remover(id: string) {
    const r = await supabase.from('rotinas').delete().eq('id', id)
    if (r.error) return setErro(mensagemErro(r.error))
    setForm(null)
    await qc.invalidateQueries({ queryKey: chave })
  }

  // Texto da semana para mandar às escolas pelo WhatsApp
  const textoSemana = () => [`*Rotina da semana de ${curta(semana)} a ${curta(somaDias(semana, 4))}*`, ...DIAS.flatMap((nome, i) => {
    const doDia = (blocos.data ?? []).filter((b) => b.dia === i + 1)
    return doDia.length ? ['', `*${nome}*`, ...doDia.map((b) => `• ${[b.horario, b.titulo].filter(Boolean).join(' ')}${b.ano_escolar ? ` (${b.ano_escolar})` : ''}`)] : []
  })].join('\n')
  const abrir = (dia: number, bloco?: Bloco) => { setErro(null); setSugestao(''); setForm({ dia, bloco }) }

  return (
    <>
      <CabecalhoPagina
        titulo="Rotinas semanais"
        descricao="Rotina pedagógica de referência da rede, semana a semana. As escolas acompanham por aqui."
        filtros={
          <>
            <Button variant="outline" size="icon" aria-label="Semana anterior" onClick={() => setSemana(somaDias(semana, -7))}><ChevronLeft /></Button>
            <Button variant="outline" onClick={() => setSemana(segundaDe(new Date()))}>Esta semana</Button>
            <Button variant="outline" size="icon" aria-label="Próxima semana" onClick={() => setSemana(somaDias(semana, 7))}><ChevronRight /></Button>
            {gere && !blocos.data?.length && <Button variant="outline" disabled={salvando} onClick={copiarAnterior}><Copy /> Copiar semana anterior</Button>}
            {!!blocos.data?.length && <Button asChild variant="outline"><a href={`https://wa.me/?text=${encodeURIComponent(textoSemana())}`} target="_blank" rel="noreferrer"><MessageCircle /> Enviar no WhatsApp</a></Button>}
          </>
        }
      />
      <ErroForm>{erro}</ErroForm>
      <Painel className="mt-2" titulo={`Semana de ${curta(semana)} a ${curta(somaDias(semana, 4))}`} descricao={`${blocos.data?.length ?? 0} ${blocos.data?.length === 1 ? 'atividade' : 'atividades'} na semana${gere ? '. Clique numa atividade para editar.' : ''}`}>
        <div className="grid gap-3 md:grid-cols-5">
          {DIAS.map((nome, i) => {
            const ehHoje = diaIso(somaDias(semana, i)) === hoje
            return (
            <div key={nome} className={cn('rounded-xl border bg-background/60', ehHoje && 'border-primary/50 ring-2 ring-primary/15')}>
              <p className="flex items-center justify-between border-b px-3 py-2 text-sm font-semibold">
                <span>{nome}{ehHoje && <span className="ml-1.5 rounded-full bg-primary px-1.5 py-0.5 text-[0.625rem] font-bold text-primary-foreground uppercase">Hoje</span>}</span>
                <span className="font-normal text-muted-foreground tabular-nums">{curta(somaDias(semana, i))}</span>
              </p>
              <ul className="space-y-2 p-3">
                {blocos.data?.filter((b) => b.dia === i + 1).map((b) => (
                  <li key={b.id}>
                    <button type="button" disabled={!gere} onClick={() => abrir(b.dia, b)} className="block w-full rounded-xl border bg-card px-3 py-2 text-left transition-colors enabled:hover:border-[var(--h-5)] disabled:cursor-default">
                      <span className="block text-xs text-muted-foreground tabular-nums">{[b.horario, b.ano_escolar].filter(Boolean).join(' · ')}</span>
                      <span className="block text-sm leading-snug font-medium">{b.titulo}</span>
                      {b.descricao && <span className="mt-1 block text-xs whitespace-pre-line text-muted-foreground">{b.descricao}</span>}
                    </button>
                  </li>
                ))}
                {gere && (
                  <li>
                    <Button variant="ghost" size="sm" className="w-full text-muted-foreground" onClick={() => abrir(i + 1)}><Plus /> Atividade</Button>
                  </li>
                )}
              </ul>
            </div>
            )
          })}
        </div>
      </Painel>
      <Dialog open={form !== null} onOpenChange={(a) => !a && setForm(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{form?.bloco ? 'Editar atividade' : 'Nova atividade da rotina'}</DialogTitle>
            <DialogDescription>Semana de {curta(semana)}.</DialogDescription>
          </DialogHeader>
          {!form?.bloco && (
            <div className="-mt-1 flex flex-wrap gap-1.5 text-xs">
              {SUGESTOES.map((x) => (
                <button key={x} type="button" onClick={() => setSugestao(x)} aria-pressed={sugestao === x}
                  className={cn('rounded-full px-2.5 py-1 font-medium transition-colors', sugestao === x ? 'bg-primary text-primary-foreground' : 'bg-muted hover:bg-accent')}>{x}</button>
              ))}
            </div>
          )}
          <form key={`${form?.bloco?.id ?? 'nova'}-${sugestao}`} onSubmit={salvar} className="grid gap-3 sm:grid-cols-2">
            <Campo rotulo="Dia">
              <Seletor name="dia" defaultValue={form?.dia ?? 1}>{DIAS.map((d, i) => <option key={d} value={i + 1}>{d}</option>)}</Seletor>
            </Campo>
            <Campo rotulo="Horário"><Input name="horario" type="time" defaultValue={form?.bloco?.horario ?? ''} /></Campo>
            <Campo rotulo="Atividade" className="sm:col-span-2"><Input name="titulo" required minLength={2} autoFocus defaultValue={form?.bloco?.titulo ?? sugestao} placeholder="Ex.: Leitura deleite" /></Campo>
            <Campo rotulo="Ano escolar" className="sm:col-span-2"><Input name="ano_escolar" defaultValue={form?.bloco?.ano_escolar ?? ''} placeholder="Ex.: 1º e 2º ano" /></Campo>
            <Campo rotulo="Orientações" className="sm:col-span-2"><Textarea name="descricao" rows={3} defaultValue={form?.bloco?.descricao ?? ''} placeholder="Como conduzir, materiais, tempo previsto…" /></Campo>
            <div className="sm:col-span-2"><ErroForm>{erro}</ErroForm></div>
            <DialogFooter className="sm:col-span-2">
              {form?.bloco && <Button type="button" variant="ghost" className="mr-auto text-[var(--h-2)]" onClick={() => remover(form.bloco!.id)}><Trash2 /> Remover</Button>}
              <Button type="button" variant="outline" onClick={() => setForm(null)}>Cancelar</Button>
              <Button type="submit" disabled={salvando}>{salvando ? 'Salvando…' : form?.bloco ? 'Salvar' : 'Adicionar'}</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </>
  )
}
