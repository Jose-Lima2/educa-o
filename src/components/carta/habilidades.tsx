import { useQueryClient } from '@tanstack/react-query'
import { useState, type FormEvent } from 'react'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { ANOS_AF, AVALIACOES_AF, COMPONENTES_AF, FAIXAS_AF, faixaAf, lerColagem, type Edicao } from '@/lib/anos-finais'
import { mensagemErro } from '@/lib/erros'
import { useSessao } from '@/lib/sessao'
import { supabase } from '@/lib/supabase'
import { Campo, ErroForm, Seletor } from './campo'
import { fmt, tintaSobre } from './escala'

type Item = { habilidade: string; percentual: number; descricao: string | null; escolas?: number }

// Legenda com quantas habilidades caem em cada faixa
export function LegendaFaixas({ itens }: { itens?: Item[] }) {
  return (
    <ul className="flex flex-wrap gap-x-4 gap-y-1.5 text-xs text-muted-foreground">
      {FAIXAS_AF.map((f, i) => {
        const n = itens?.filter((x) => faixaAf(x.percentual) === f).length
        return (
          <li key={f.nome} className="flex items-center gap-1.5">
            <span className="size-2.5 rounded-sm" style={{ background: f.cor }} aria-hidden />
            {f.nome} <span className="tabular-nums">({i === 0 ? '< 40' : i === 3 ? '≥ 75' : `${FAIXAS_AF[i - 1]!.ate}–${f.ate - 1}`}%){n !== undefined ? ` · ${n}` : ''}</span>
          </li>
        )
      })}
    </ul>
  )
}

// Grade de habilidades: cada quadro com a % de acerto na cor da faixa
export function GradeHabilidades({ itens }: { itens: Item[] }) {
  return (
    <ul className="grid gap-2" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(5.5rem, 1fr))' }}>
      {itens.map((h) => {
        const f = faixaAf(h.percentual)
        return (
          <li key={h.habilidade} title={`${h.habilidade}${h.descricao ? ` · ${h.descricao}` : ''} · ${f.nome}`}
            className="rounded-xl px-3 py-2.5" style={{ background: f.cor, color: tintaSobre(f.cor) }}>
            <p className="text-xs font-semibold opacity-85">{h.habilidade}</p>
            <p className="text-lg leading-tight font-bold tabular-nums">{fmt(h.percentual, 0)}%</p>
          </li>
        )
      })}
    </ul>
  )
}

// Habilidades para priorizar: as de menor acerto
export function Prioridades({ itens, limite = 5 }: { itens: Item[]; limite?: number }) {
  const lista = [...itens].sort((a, b) => a.percentual - b.percentual).slice(0, limite)
  return (
    <ol className="divide-y">
      {lista.map((h, i) => (
        <li key={h.habilidade} className="flex items-baseline gap-3 py-2.5">
          <span className="w-5 text-xs font-semibold text-muted-foreground tabular-nums">{i + 1}º</span>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold">{h.habilidade}</p>
            {h.descricao && <p className="line-clamp-2 text-xs text-muted-foreground">{h.descricao}</p>}
          </div>
          <span className="text-sm font-bold tabular-nums" style={{ color: `color-mix(in srgb, ${faixaAf(h.percentual).cor}, black 30%)` }}>{fmt(h.percentual, 0)}%</span>
        </li>
      ))}
    </ol>
  )
}

// Lançamento: escolhe a avaliação e cola as linhas da planilha (habilidade e % de acerto)
export function LancarHabilidades({ aberto, onFechar, escolas, edicoes }: {
  aberto: boolean; onFechar: () => void; escolas: { id: string; nome: string }[]; edicoes: Edicao[]
}) {
  const { claims } = useSessao()
  const qc = useQueryClient()
  const [texto, setTexto] = useState('')
  const [erro, setErro] = useState<string | null>(null)
  const [salvando, setSalvando] = useState(false)
  const lidas = lerColagem(texto)
  const minhas = claims?.papel === 'diretor' ? escolas.filter((e) => e.id === claims.escolaId) : escolas

  async function salvar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (salvando) return
    const f = new FormData(e.currentTarget)
    if (!lidas.linhas.length) return setErro('Cole ao menos uma linha com a habilidade e o percentual de acerto.')
    if (lidas.erros.length) return setErro(`Corrija as linhas: ${lidas.erros.slice(0, 3).join(', ')}`)
    const escola = String(f.get('escola'))
    const participantes = String(f.get('participantes')).trim()
    const base = {
      municipio_id: claims!.municipioId!, escola_id: escola, ano_letivo: Number(f.get('ano_letivo')),
      avaliacao: String(f.get('avaliacao')), edicao: String(f.get('edicao')).trim(),
      bimestre: f.get('bimestre') ? Number(f.get('bimestre')) : null, componente: String(f.get('componente')),
      ano_escolar: Number(f.get('ano_escolar')), participantes: participantes ? Number(participantes) : null,
    }
    setSalvando(true)
    const { error } = await supabase.from('habilidades_resultados').upsert(
      lidas.linhas.map((l) => ({ ...base, ...l, atualizado_em: new Date().toISOString() })),
      { onConflict: 'escola_id,ano_letivo,avaliacao,edicao,componente,ano_escolar,habilidade' },
    )
    setSalvando(false)
    if (error) return setErro(mensagemErro(error))
    await qc.invalidateQueries({ queryKey: ['habilidades'] })
    setTexto('')
    onFechar()
  }

  return (
    <Dialog open={aberto} onOpenChange={(a) => !a && onFechar()}>
      <DialogContent className="max-h-[92svh] overflow-y-auto sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>Lançar resultados por habilidade</DialogTitle>
          <DialogDescription>Lançado uma vez, o resultado alimenta o painel, o mapa de habilidades e a página da escola.</DialogDescription>
        </DialogHeader>
        <form onSubmit={salvar} className="grid gap-3 sm:grid-cols-2">
          <Campo rotulo="Escola" className="sm:col-span-2">
            <Seletor name="escola" required defaultValue={minhas.length === 1 ? minhas[0]!.id : ''}>
              {minhas.length > 1 && <option value="" disabled>Escolha a escola</option>}
              {minhas.map((e) => <option key={e.id} value={e.id}>{e.nome}</option>)}
            </Seletor>
          </Campo>
          <Campo rotulo="Avaliação">
            <Seletor name="avaliacao" defaultValue="simulado">
              {Object.entries(AVALIACOES_AF).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </Seletor>
          </Campo>
          <Campo rotulo="Nome da aplicação" dica="Use o mesmo nome em todas as escolas">
            <Input name="edicao" required maxLength={60} list="edicoes-af" placeholder="Ex.: Simulado 1" />
            <datalist id="edicoes-af">{[...new Set(edicoes.map((x) => x.edicao))].map((x) => <option key={x} value={x} />)}</datalist>
          </Campo>
          <Campo rotulo="Ano letivo">
            <Input name="ano_letivo" type="number" required min={2015} max={2100} defaultValue={new Date().getFullYear()} />
          </Campo>
          <Campo rotulo="Bimestre">
            <Seletor name="bimestre" defaultValue="">
              <option value="">Não se aplica</option>
              {[1, 2, 3, 4].map((b) => <option key={b} value={b}>{b}º bimestre</option>)}
            </Seletor>
          </Campo>
          <Campo rotulo="Componente">
            <Seletor name="componente" defaultValue="lingua_portuguesa">
              {Object.entries(COMPONENTES_AF).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </Seletor>
          </Campo>
          <Campo rotulo="Ano escolar">
            <Seletor name="ano_escolar" defaultValue="9">
              {ANOS_AF.map((a) => <option key={a} value={a}>{a}º ano</option>)}
            </Seletor>
          </Campo>
          <Campo rotulo="Estudantes avaliados" dica="Opcional; pondera a média da rede">
            <Input name="participantes" type="number" min={0} max={100000} />
          </Campo>
          <Campo rotulo="Habilidades e % de acerto" className="sm:col-span-2" dica="Cole da planilha: uma por linha, ex.: H1 82 (a descrição pode vir numa 3ª coluna)">
            <Textarea value={texto} onChange={(e) => { setTexto(e.target.value); setErro(null) }} rows={7} className="font-mono text-sm" placeholder={'H1\t82\nH2\t73\nH3\t38'} />
          </Campo>
          <p className="text-xs text-muted-foreground sm:col-span-2" aria-live="polite">
            {lidas.linhas.length} {lidas.linhas.length === 1 ? 'habilidade reconhecida' : 'habilidades reconhecidas'}
            {lidas.erros.length > 0 && <span className="font-semibold text-destructive"> · {lidas.erros.length} com erro</span>}
          </p>
          <div className="sm:col-span-2"><ErroForm>{erro}</ErroForm></div>
          <DialogFooter className="sm:col-span-2">
            <Button type="button" variant="outline" onClick={onFechar}>Cancelar</Button>
            <Button type="submit" disabled={salvando}>{salvando ? 'Salvando…' : 'Lançar'}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
