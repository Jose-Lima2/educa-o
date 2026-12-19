import { useQuery, useQueryClient } from '@tanstack/react-query'
import { ChevronLeft, ChevronRight, Copy, Plus, Trash2 } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { diaIso } from '@/components/carta/agenda'
import { CabecalhoPagina } from '@/components/carta/cabecalho'
import { Campo, ErroForm, Seletor } from '@/components/carta/campo'
import { Painel } from '@/components/carta/painel'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { useMunicipio } from '@/lib/dados'
import { mensagemErro } from '@/lib/erros'
import { podeGerir } from '@/lib/permissoes'
import { useSessao } from '@/lib/sessao'
import { supabase, type Segmento } from '@/lib/supabase'

const DIAS = ['Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta']
const segundaDe = (d: Date) => { const s = new Date(d); s.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return s }
const somaDias = (d: Date, n: number) => { const s = new Date(d); s.setDate(d.getDate() + n); return s }
const curta = (d: Date) => d.toLocaleDateString('pt-BR', { day: 'numeric', month: 'short' }).replace('.', '')

// Rotina pedagógica de referência, semana a semana, mantida pela coordenação
export default function Rotinas({ segmento = 'anos_iniciais' }: { segmento?: Segmento }) {
  const { claims } = useSessao()
  const m = useMunicipio().data?.id
  const qc = useQueryClient()
  const [semana, setSemana] = useState(() => segundaDe(new Date()))
  const [novoDia, setNovoDia] = useState<number | null>(null)
  const [erro, setErro] = useState<string | null>(null)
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
    const r = await supabase.from('rotinas').insert({
      municipio_id: m!, segmento, semana: diaIso(semana), dia: Number(f.get('dia')),
      horario: String(f.get('horario') || '') || null, ano_escolar: String(f.get('ano_escolar') || '') || null, titulo: String(f.get('titulo')).trim(),
    })
    if (r.error) return setErro(mensagemErro(r.error))
    setNovoDia(null)
    await qc.invalidateQueries({ queryKey: chave })
  }

  async function copiarAnterior() {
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
    await qc.invalidateQueries({ queryKey: chave })
  }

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
            {gere && !blocos.data?.length && <Button variant="outline" onClick={copiarAnterior}><Copy /> Copiar semana anterior</Button>}
          </>
        }
      />
      <ErroForm>{erro}</ErroForm>
      <Painel className="mt-2" titulo={`Semana de ${curta(semana)} a ${curta(somaDias(semana, 4))}`} descricao="Blocos diários com o ano escolar indicado">
        <div className="grid gap-3 md:grid-cols-5">
          {DIAS.map((nome, i) => (
            <div key={nome} className="rounded-xl border bg-background/60">
              <p className="flex items-center justify-between border-b px-3 py-2 text-sm font-semibold">
                {nome} <span className="font-normal text-muted-foreground tabular-nums">{curta(somaDias(semana, i))}</span>
              </p>
              <ul className="space-y-2 p-3">
                {blocos.data?.filter((b) => b.dia === i + 1).map((b) => (
                  <li key={b.id} className="group relative rounded-xl border bg-card px-3 py-2 transition-colors hover:border-[var(--h-5)]">
                    <p className="text-xs text-muted-foreground tabular-nums">{[b.horario, b.ano_escolar].filter(Boolean).join(' · ')}</p>
                    <p className="text-sm font-medium leading-snug">{b.titulo}</p>
                    {gere && (
                      <button type="button" onClick={() => remover(b.id)} aria-label={`Remover ${b.titulo}`} className="absolute top-1.5 right-1.5 rounded p-1 text-muted-foreground opacity-0 transition-opacity group-hover:opacity-100 hover:text-destructive focus-visible:opacity-100">
                        <Trash2 className="size-3.5" />
                      </button>
                    )}
                  </li>
                ))}
                {gere && (
                  <li>
                    <Button variant="ghost" size="sm" className="w-full text-muted-foreground" onClick={() => { setErro(null); setNovoDia(i + 1) }}><Plus /> Bloco</Button>
                  </li>
                )}
              </ul>
            </div>
          ))}
        </div>
      </Painel>
      <Dialog open={novoDia !== null} onOpenChange={(a) => !a && setNovoDia(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Novo bloco da rotina</DialogTitle>
            <DialogDescription>Semana de {curta(semana)}.</DialogDescription>
          </DialogHeader>
          <form onSubmit={salvar} className="grid gap-3 sm:grid-cols-2">
            <Campo rotulo="Dia">
              <Seletor name="dia" defaultValue={novoDia ?? 1}>{DIAS.map((d, i) => <option key={d} value={i + 1}>{d}</option>)}</Seletor>
            </Campo>
            <Campo rotulo="Horário"><Input name="horario" type="time" /></Campo>
            <Campo rotulo="Atividade" className="sm:col-span-2"><Input name="titulo" required minLength={2} autoFocus placeholder="Ex.: Leitura deleite" /></Campo>
            <Campo rotulo="Ano escolar" className="sm:col-span-2"><Input name="ano_escolar" placeholder="Ex.: 1º e 2º ano" /></Campo>
            <div className="sm:col-span-2"><ErroForm>{erro}</ErroForm></div>
            <DialogFooter className="sm:col-span-2">
              <Button type="button" variant="outline" onClick={() => setNovoDia(null)}>Cancelar</Button>
              <Button type="submit">Adicionar</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </>
  )
}
