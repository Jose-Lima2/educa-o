import { useQueryClient } from '@tanstack/react-query'
import { useState, type FormEvent } from 'react'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/components/ui/sheet'
import { Textarea } from '@/components/ui/textarea'
import type { Tables } from '@/lib/database.types'
import { mensagemErro } from '@/lib/erros'
import { NOME_SEGMENTO, podeLancar } from '@/lib/permissoes'
import { useSessao } from '@/lib/sessao'
import { supabase, type Segmento } from '@/lib/supabase'
import { cn } from '@/lib/utils'
import { Campo, ErroForm, Seletor } from './campo'
import { faixa, fmt, tintaSobre } from './escala'

export type Indicador = Tables<'indicadores'>
export type Lancamento = Tables<'lancamentos'>
export type EscolaLite = Pick<Tables<'escolas'>, 'id' | 'nome' | 'codigo_inep' | 'segmentos'>

export const PERIODOS: Record<string, string[]> = {
  mensal: ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'],
  bimestral: ['1º bim.', '2º bim.', '3º bim.', '4º bim.'],
  trimestral: ['1º tri.', '2º tri.', '3º tri.'],
  semestral: ['1º sem.', '2º sem.'],
  anual: ['Ano'],
}
const ANOS_DO_SEGMENTO: Record<Segmento, number[]> = { infantil: [0], anos_iniciais: [1, 2, 3, 4, 5], anos_finais: [6, 7, 8, 9] }
export const nomeAno = (a: number | null) => (a === null ? 'Todo o segmento' : a === 0 ? 'Educação Infantil' : `${a}º ano`)
export const unid = (v: number, u: string) => (u === '%' ? `${fmt(v)}%` : `${fmt(v)} ${u}`)

// Cor pela distância relativa à meta (100 = meta atingida)
export const corValor = (v: number, meta: number) => faixa(meta ? (v / meta) * 100 : 0, 100).cor

// ---------- criar / editar meta ----------
export function IndicadorDialog({ aberto, onFechar, indicador, segmentoPagina, ano }: {
  aberto: boolean
  onFechar: () => void
  indicador?: Indicador | null
  segmentoPagina: Segmento | null
  ano: number
}) {
  const { claims } = useSessao()
  const qc = useQueryClient()
  const ehGerente = claims?.papel === 'gerente'
  const [seg, setSeg] = useState<Segmento>(indicador?.segmento ?? (ehGerente ? segmentoPagina ?? 'anos_iniciais' : claims!.segmento!))
  const [erro, setErro] = useState<string | null>(null)
  const [salvando, setSalvando] = useState(false)
  const [confirmar, setConfirmar] = useState(false)

  async function salvar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const f = new FormData(e.currentTarget)
    const anoEscolar = String(f.get('ano_escolar'))
    const linha = {
      titulo: String(f.get('titulo')).trim(),
      descricao: String(f.get('descricao') ?? '').trim() || null,
      segmento: seg,
      ano_escolar: anoEscolar === '' ? null : Number(anoEscolar),
      unidade: String(f.get('unidade')),
      valor_meta: Number(String(f.get('valor_meta')).replace(',', '.')),
      periodicidade: String(f.get('periodicidade')),
      ano_letivo: Number(f.get('ano_letivo')),
    }
    if (!Number.isFinite(linha.valor_meta)) return setErro('Informe a meta como número.')
    setSalvando(true)
    const { error } = indicador
      ? await supabase.from('indicadores').update(linha).eq('id', indicador.id)
      : await supabase.from('indicadores').insert({ ...linha, municipio_id: claims!.municipioId! })
    setSalvando(false)
    if (error) return setErro(mensagemErro(error))
    await qc.invalidateQueries({ queryKey: ['indicadores'] })
    onFechar()
  }

  async function excluir() {
    const { error } = await supabase.from('indicadores').delete().eq('id', indicador!.id)
    if (error) return setErro(mensagemErro(error))
    await qc.invalidateQueries({ queryKey: ['indicadores'] })
    onFechar()
  }

  return (
    <Dialog open={aberto} onOpenChange={(a) => !a && onFechar()}>
      <DialogContent className="max-h-[92svh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{indicador ? 'Editar meta' : 'Nova meta'}</DialogTitle>
          <DialogDescription>As escolas do segmento passam a lançar o resultado desta meta a cada período.</DialogDescription>
        </DialogHeader>
        <form onSubmit={salvar} className="grid gap-3 sm:grid-cols-2">
          <Campo rotulo="O que deve ser atingido" className="sm:col-span-2">
            <Input name="titulo" required minLength={3} defaultValue={indicador?.titulo} placeholder="Ex.: Estudantes leitores fluentes no 2º ano" autoFocus />
          </Campo>
          <Campo rotulo="Segmento">
            {ehGerente ? (
              <Seletor value={seg} onChange={(e) => setSeg(e.target.value as Segmento)}>
                {Object.entries(NOME_SEGMENTO).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
              </Seletor>
            ) : (
              <Input value={NOME_SEGMENTO[seg]} disabled />
            )}
          </Campo>
          <Campo rotulo="Ano escolar">
            <Seletor name="ano_escolar" defaultValue={indicador?.ano_escolar ?? ''} key={seg}>
              <option value="">Todo o segmento</option>
              {ANOS_DO_SEGMENTO[seg].map((a) => <option key={a} value={a}>{nomeAno(a)}</option>)}
            </Seletor>
          </Campo>
          <Campo rotulo="Meta">
            <Input name="valor_meta" required inputMode="decimal" defaultValue={indicador?.valor_meta ?? ''} placeholder="Ex.: 70" />
          </Campo>
          <Campo rotulo="Unidade">
            <Seletor name="unidade" defaultValue={indicador?.unidade ?? '%'}>
              <option value="%">Percentual (%)</option>
              <option value="pontos">Pontos (proficiência)</option>
              <option value="número">Número</option>
            </Seletor>
          </Campo>
          <Campo rotulo="Lançamento" dica="Quando as escolas informam o resultado">
            <Seletor name="periodicidade" defaultValue={indicador?.periodicidade ?? 'bimestral'}>
              <option value="mensal">Mensal</option>
              <option value="bimestral">Bimestral</option>
              <option value="trimestral">Trimestral</option>
              <option value="semestral">Semestral</option>
              <option value="anual">Anual</option>
            </Seletor>
          </Campo>
          <Campo rotulo="Ano letivo">
            <Input name="ano_letivo" type="number" required min={2020} max={2035} defaultValue={indicador?.ano_letivo ?? ano} />
          </Campo>
          <Campo rotulo="Como medir" className="sm:col-span-2" dica="Oriente as escolas: instrumento, quem é avaliado, como calcular">
            <Textarea name="descricao" rows={3} defaultValue={indicador?.descricao ?? ''} />
          </Campo>
          <div className="sm:col-span-2"><ErroForm>{erro}</ErroForm></div>
          <DialogFooter className="sm:col-span-2">
            {indicador && (confirmar ? (
              <Button type="button" variant="destructive" className="sm:mr-auto" onClick={excluir}>Excluir meta e lançamentos</Button>
            ) : (
              <Button type="button" variant="ghost" className="text-destructive hover:text-destructive sm:mr-auto" onClick={() => setConfirmar(true)}>Excluir</Button>
            ))}
            <Button type="button" variant="outline" onClick={onFechar}>Cancelar</Button>
            <Button type="submit" disabled={salvando}>{salvando ? 'Salvando…' : 'Salvar meta'}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}

// ---------- grade escolas × períodos ----------
function Celula({ indicador, escola, periodo, lancamento }: { indicador: Indicador; escola: EscolaLite; periodo: number; lancamento?: Lancamento }) {
  const { claims } = useSessao()
  const qc = useQueryClient()
  const [estado, setEstado] = useState<'ok' | 'salvando' | 'erro'>('ok')
  const pode = podeLancar(claims, indicador.segmento, escola.id)
  const atual = lancamento ? String(lancamento.valor).replace('.', ',') : ''
  const rotulo = `${escola.nome}, ${PERIODOS[indicador.periodicidade]![periodo - 1]}`

  async function salvar(texto: string) {
    const t = texto.trim()
    if (t === atual) return
    setEstado('salvando')
    const valor = Number(t.replace(',', '.'))
    const r = t === ''
      ? await supabase.from('lancamentos').delete().eq('id', lancamento!.id)
      : Number.isFinite(valor)
        ? await supabase.from('lancamentos').upsert(
            { municipio_id: indicador.municipio_id, escola_id: escola.id, indicador_id: indicador.id, segmento: indicador.segmento, periodo, valor },
            { onConflict: 'indicador_id,escola_id,periodo' },
          )
        : { error: { message: 'número inválido' } }
    setEstado(r.error ? 'erro' : 'ok')
    if (!r.error) await qc.invalidateQueries({ queryKey: ['lancamentos'] })
  }

  const cor = lancamento ? corValor(lancamento.valor, indicador.valor_meta) : undefined
  if (!pode) {
    return (
      <td className="px-1 py-1">
        <span className="block rounded px-2 py-1.5 text-right text-sm tabular-nums" style={cor ? { background: cor, color: tintaSobre(cor) } : undefined}>
          {lancamento ? fmt(lancamento.valor) : '—'}
        </span>
      </td>
    )
  }
  return (
    <td className="px-1 py-1">
      <input
        aria-label={rotulo}
        inputMode="decimal"
        defaultValue={atual}
        key={atual}
        onBlur={(e) => salvar(e.target.value)}
        onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
        placeholder="—"
        className={cn(
          'h-8 w-full min-w-16 rounded border border-transparent px-2 text-right text-sm tabular-nums outline-none transition-[background,border-color,box-shadow] placeholder:text-muted-foreground/60 hover:border-input focus:bg-card focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/40',
          estado === 'salvando' && 'opacity-60',
          estado === 'erro' && 'border-destructive',
        )}
        style={cor ? { background: `color-mix(in srgb, ${cor} 30%, var(--card))` } : { background: 'var(--muted)' }}
      />
    </td>
  )
}

export function LancamentosSheet({ indicador, escolas, lancamentos, onFechar }: {
  indicador: Indicador | null
  escolas: EscolaLite[]
  lancamentos: Lancamento[]
  onFechar: () => void
}) {
  const periodos = indicador ? PERIODOS[indicador.periodicidade]! : []
  const doInd = lancamentos.filter((l) => l.indicador_id === indicador?.id)
  const valor = (escola: string, p: number) => doInd.find((l) => l.escola_id === escola && l.periodo === p)
  const media = (p: number) => {
    const v = doInd.filter((l) => l.periodo === p).map((l) => l.valor)
    return v.length ? v.reduce((a, b) => a + b, 0) / v.length : null
  }
  return (
    <Sheet open={!!indicador} onOpenChange={(a) => !a && onFechar()}>
      <SheetContent className="w-full overflow-y-auto data-[side=right]:w-full data-[side=right]:sm:max-w-3xl">
        {indicador && (
          <>
            <SheetHeader>
              <SheetTitle className="text-xl">{indicador.titulo}</SheetTitle>
              <SheetDescription>
                Meta {unid(indicador.valor_meta, indicador.unidade)} · {nomeAno(indicador.ano_escolar)} · {indicador.ano_letivo}. Digite o valor e saia do campo para salvar; apague para remover.
              </SheetDescription>
            </SheetHeader>
            <div className="px-4 pb-8">
              {indicador.descricao && <p className="mb-4 rounded-xl bg-muted/60 px-3 py-2 text-sm whitespace-pre-line">{indicador.descricao}</p>}
              {escolas.length ? (
                <div className="overflow-x-auto rounded-xl border">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b bg-muted/50 text-xs text-muted-foreground">
                        <th className="sticky left-0 bg-muted px-3 py-2 text-left font-medium">Escola</th>
                        {periodos.map((p) => <th key={p} className="px-2 py-2 text-right font-medium whitespace-nowrap">{p}</th>)}
                      </tr>
                    </thead>
                    <tbody>
                      {escolas.map((e) => (
                        <tr key={e.id} className="border-b last:border-0">
                          <th scope="row" className="sticky left-0 max-w-52 truncate bg-card px-3 py-1 text-left font-medium">{e.nome}</th>
                          {periodos.map((_, i) => <Celula key={i} indicador={indicador} escola={e} periodo={i + 1} lancamento={valor(e.id, i + 1)} />)}
                        </tr>
                      ))}
                    </tbody>
                    {escolas.length > 1 && (
                      <tfoot>
                        <tr className="border-t bg-muted/40">
                          <th scope="row" className="sticky left-0 bg-muted px-3 py-2 text-left text-xs font-semibold">Média da rede</th>
                          {periodos.map((_, i) => {
                            const m = media(i + 1)
                            return <td key={i} className="px-3 py-2 text-right font-semibold tabular-nums">{m === null ? '—' : fmt(m)}</td>
                          })}
                        </tr>
                      </tfoot>
                    )}
                  </table>
                </div>
              ) : (
                <p className="rounded-xl border border-dashed px-4 py-6 text-center text-sm text-muted-foreground">
                  Nenhuma escola marcada como atendendo {NOME_SEGMENTO[indicador.segmento]}. A gerência marca isso em Equipe e escolas.
                </p>
              )}
            </div>
          </>
        )}
      </SheetContent>
    </Sheet>
  )
}
