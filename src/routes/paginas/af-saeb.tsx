import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Pencil, Trash2, Upload } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { faixaKpi, Kpi } from '@/components/carta/acompanhamento'
import { CabecalhoPagina } from '@/components/carta/cabecalho'
import { Campo, ErroForm, Seletor } from '@/components/carta/campo'
import { fmt, tintaSobre } from '@/components/carta/escala'
import { GradeHabilidades, LancarHabilidades, LegendaFaixas, Prioridades } from '@/components/carta/habilidades'
import { Painel, Vazio } from '@/components/carta/painel'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Skeleton } from '@/components/ui/skeleton'
import {
  ANOS_AF, AVALIACOES_AF, chaveEdicao, COMPONENTES_AF, edicoesAf, faixaAf, mapaHabilidades, nomeEdicao,
  useEscolasAf, useHabilidades, type ResultadoHabilidade,
} from '@/lib/anos-finais'
import { useMunicipio, useResultadosEscola } from '@/lib/dados'
import { mensagemErro } from '@/lib/erros'
import { podeGerir } from '@/lib/permissoes'
import { useSessao } from '@/lib/sessao'
import { supabase } from '@/lib/supabase'

const ANO_META = 2027

// Central IDEB e SAEB 2027: mapa de habilidades, comparativo entre escolas, IDEB e metas por escola
export default function CentralSaeb() {
  const { claims } = useSessao()
  const hab = useHabilidades()
  const escolas = useEscolasAf()
  const lista = hab.data ?? []
  const eds = edicoesAf(lista)
  const [edicao, setEdicao] = useState<string>('')
  const [componente, setComponente] = useState('lingua_portuguesa')
  const [ano, setAno] = useState(9)
  const [escola, setEscola] = useState('')
  const [lancar, setLancar] = useState(false)
  const ed = edicao || eds.at(-1)?.chave
  const gere = podeGerir(claims, 'anos_finais')
  const lanca = gere || claims?.papel === 'diretor'

  const daEdicao = lista.filter((r) => chaveEdicao(r) === ed && r.componente === componente && r.ano_escolar === ano)
  const filtradas = daEdicao.filter((r) => !escola || r.escola_id === escola)
  const mapa = mapaHabilidades(filtradas)
  const criticas = mapa.filter((h) => faixaAf(h.percentual).nome === 'Crítico').length
  const mediaGeral = mapa.length ? mapa.reduce((a, h) => a + h.percentual, 0) / mapa.length : undefined
  const comLancamento = new Set(daEdicao.map((r) => r.escola_id)).size

  return (
    <>
      <CabecalhoPagina
        titulo="Central IDEB e SAEB 2027"
        descricao="Habilidades de Língua Portuguesa e Matemática do 6º ao 9º ano, escola a escola, e o caminho até a meta do IDEB."
        filtros={lanca && <Button className="h-10 px-5" onClick={() => setLancar(true)}><Upload /> Lançar resultados</Button>}
      />

      {hab.isLoading ? <Skeleton className="h-96" /> : !eds.length ? (
        <Vazio titulo="Nenhum resultado por habilidade ainda">
          Lance a avaliação diagnóstica, o CAEd ou um simulado SAEB: cole da planilha a habilidade e o percentual de acerto.
        </Vazio>
      ) : (
        <>
          <div className="mb-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
            <Seletor aria-label="Avaliação" value={ed} onChange={(e) => setEdicao(e.target.value)} className="col-span-2 lg:col-span-1">
              {[...eds].reverse().map((e) => <option key={e.chave} value={e.chave}>{nomeEdicao(e)}</option>)}
            </Seletor>
            <Seletor aria-label="Componente" value={componente} onChange={(e) => setComponente(e.target.value)}>
              {Object.entries(COMPONENTES_AF).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </Seletor>
            <Seletor aria-label="Ano escolar" value={ano} onChange={(e) => setAno(+e.target.value)}>
              {ANOS_AF.map((a) => <option key={a} value={a}>{a}º ano</option>)}
            </Seletor>
            {(escolas.data?.length ?? 0) > 1 && (
              <Seletor aria-label="Escola" value={escola} onChange={(e) => setEscola(e.target.value)} className="col-span-2 lg:col-span-1">
                <option value="">Todas as escolas</option>
                {escolas.data!.map((e) => <option key={e.id} value={e.id}>{e.nome}</option>)}
              </Seletor>
            )}
          </div>

          <dl className={faixaKpi}>
            <Kpi rotulo="Média de acerto" valor={mediaGeral !== undefined ? `${fmt(mediaGeral, 0)}%` : '—'} nota={mediaGeral !== undefined ? faixaAf(mediaGeral).nome : 'sem lançamento'} />
            <Kpi rotulo="Habilidades avaliadas" valor={mapa.length} />
            <Kpi rotulo="Em nível crítico" valor={criticas} nota="abaixo de 40% de acerto" />
            <Kpi rotulo="Escolas que lançaram" valor={`${comLancamento}/${escolas.data?.length ?? 0}`} nota="nesta avaliação e ano" />
          </dl>

          <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-3">
            <Painel className="lg:col-span-2" titulo="Mapa de aprendizagem por habilidade" descricao={`${COMPONENTES_AF[componente]} · ${ano}º ano${escola ? ` · ${escolas.data?.find((e) => e.id === escola)?.nome}` : escolas.data?.length === 1 ? ` · ${escolas.data[0]!.nome}` : ' · média da rede'}`}>
              {mapa.length ? (
                <div className="grid gap-4"><LegendaFaixas itens={mapa} /><GradeHabilidades itens={mapa} /></div>
              ) : <Vazio titulo="Sem lançamento">Nenhuma escola lançou este componente e ano nesta avaliação.</Vazio>}
            </Painel>
            <Painel titulo="Priorizar no planejamento" descricao="Habilidades com menor acerto: foco do planejamento unificado e das formações">
              {mapa.length ? <Prioridades itens={mapa} limite={6} /> : <p className="text-sm text-muted-foreground">—</p>}
            </Painel>
            {!escola && comLancamento > 1 && <Comparativo linhas={daEdicao} escolas={escolas.data ?? []} />}
          </div>
        </>
      )}

      <IdebEscolas gere={gere} />
      {eds.length > 0 && <Lancamentos linhas={lista} escolas={escolas.data ?? []} podeExcluir={(e) => gere || claims?.escolaId === e} />}

      <LancarHabilidades aberto={lancar} onFechar={() => setLancar(false)} escolas={escolas.data ?? []} edicoes={eds} />
    </>
  )
}

// Escolas × habilidades, com a cor da faixa em cada célula
function Comparativo({ linhas, escolas }: { linhas: ResultadoHabilidade[]; escolas: { id: string; nome: string }[] }) {
  const habs = mapaHabilidades(linhas).map((h) => h.habilidade)
  const valor = new Map(linhas.map((r) => [`${r.escola_id}|${r.habilidade}`, Number(r.percentual)]))
  const comDados = escolas.filter((e) => linhas.some((r) => r.escola_id === e.id))
  return (
    <Painel className="lg:col-span-3" titulo="Comparativo entre escolas" descricao="% de acerto de cada escola em cada habilidade">
      <div className="overflow-x-auto">
        <table className="border-separate border-spacing-1 text-xs">
          <thead>
            <tr>
              <th className="sticky left-0 z-[1] bg-card text-left font-medium text-muted-foreground">Escola</th>
              {habs.map((h) => <th key={h} className="min-w-10 font-medium text-muted-foreground">{h}</th>)}
            </tr>
          </thead>
          <tbody>
            {comDados.map((e) => (
              <tr key={e.id}>
                <th scope="row" className="sticky left-0 z-[1] max-w-56 truncate bg-card pr-3 text-left text-sm font-medium">{e.nome}</th>
                {habs.map((h) => {
                  const v = valor.get(`${e.id}|${h}`)
                  if (v === undefined) return <td key={h} className="rounded-md bg-muted text-center text-muted-foreground"><span className="block w-10 leading-8">–</span></td>
                  const cor = faixaAf(v).cor
                  return <td key={h} className="rounded-md text-center font-semibold tabular-nums" style={{ background: cor, color: tintaSobre(cor) }}><span className="block w-10 leading-8">{fmt(v, 0)}</span></td>
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Painel>
  )
}

// IDEB do 9º ano: histórico de cada escola e a meta de 2027 definida pela rede
function IdebEscolas({ gere }: { gere: boolean }) {
  const m = useMunicipio().data?.id
  const qc = useQueryClient()
  const ideb = useResultadosEscola('IDEB', { ano: 9 })
  const escolasAf = useEscolasAf()
  const [editar, setEditar] = useState<{ id: string; nome: string; meta?: number } | null>(null)
  const metas = useQuery({
    queryKey: ['metas-ideb-escolas', m],
    enabled: !!m,
    queryFn: async () => {
      const { data, error } = await supabase.from('metas').select('escola_id, ano_letivo, valor_meta, avaliacao:avaliacoes!inner(id, sigla)')
        .eq('municipio_id', m!).eq('avaliacao.sigla', 'IDEB').eq('ano_escolar', 9).not('escola_id', 'is', null)
      if (error) throw error
      return data
    },
  })
  const afIds = new Set((escolasAf.data ?? []).map((e) => e.id))
  const linhas = (ideb.data ?? []).filter((r) => afIds.has(r.escola.id) && r.valor !== null)
  const eds = [...new Set(linhas.map((r) => r.edicao))].sort().slice(-4)
  const valor = new Map(linhas.map((r) => [`${r.escola.id}|${r.edicao}`, Number(r.valor)]))
  const meta = (id: string) => metas.data?.find((x) => x.escola_id === id && x.ano_letivo === ANO_META)?.valor_meta
  if (!escolasAf.data?.length) return null

  return (
    <Painel className="mt-5" titulo="IDEB do 9º ano por escola" descricao={`Últimas edições e a meta da rede para ${ANO_META}`}>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[560px] text-sm">
          <thead>
            <tr className="border-b text-left text-xs text-muted-foreground">
              <th className="py-2 font-medium">Escola</th>
              {eds.map((e) => <th key={e} className="py-2 text-right font-medium tabular-nums">{e}</th>)}
              <th className="py-2 text-right font-medium">Meta {ANO_META}</th>
              <th className="py-2 text-right font-medium">Falta</th>
            </tr>
          </thead>
          <tbody>
            {escolasAf.data.map((e) => {
              const ult = [...eds].reverse().map((x) => valor.get(`${e.id}|${x}`)).find((v) => v !== undefined)
              const mt = meta(e.id)
              const falta = mt != null && ult !== undefined ? Number(mt) - ult : undefined
              return (
                <tr key={e.id} className="border-b border-border/60 last:border-0">
                  <td className="py-2.5 pr-3 font-medium">{e.nome}</td>
                  {eds.map((x) => { const v = valor.get(`${e.id}|${x}`); return <td key={x} className="py-2.5 text-right tabular-nums">{v !== undefined ? fmt(v) : '—'}</td> })}
                  <td className="py-2.5 text-right tabular-nums">
                    {gere ? (
                      <button type="button" onClick={() => setEditar({ id: e.id, nome: e.nome, meta: mt != null ? Number(mt) : undefined })}
                        className="inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 font-semibold text-primary hover:bg-muted">
                        {mt != null ? fmt(Number(mt)) : 'Definir'} <Pencil className="size-3" />
                      </button>
                    ) : mt != null ? fmt(Number(mt)) : '—'}
                  </td>
                  <td className={`py-2.5 text-right font-semibold tabular-nums ${falta !== undefined && falta > 0 ? 'text-[color-mix(in_srgb,var(--h-2),black_25%)]' : 'text-[#248a57]'}`}>
                    {falta === undefined ? '—' : falta > 0 ? `+${fmt(falta)}` : 'Alcançada'}
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
      {editar && <MetaDialog escola={editar} municipioId={m!} onFechar={async (salvou) => { setEditar(null); if (salvou) await qc.invalidateQueries({ queryKey: ['metas-ideb-escolas'] }) }} />}
    </Painel>
  )
}

function MetaDialog({ escola, municipioId, onFechar }: { escola: { id: string; nome: string; meta?: number }; municipioId: string; onFechar: (salvou: boolean) => void }) {
  const [erro, setErro] = useState<string | null>(null)
  const [salvando, setSalvando] = useState(false)
  async function salvar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const v = Number(String(new FormData(e.currentTarget).get('meta')).replace(',', '.'))
    if (!Number.isFinite(v) || v < 0 || v > 10) return setErro('A meta do IDEB vai de 0 a 10.')
    setSalvando(true)
    const av = await supabase.from('avaliacoes').select('id').eq('sigla', 'IDEB').single()
    const { error } = av.error ? av : await supabase.from('metas').upsert({
      municipio_id: municipioId, escola_id: escola.id, ano_letivo: ANO_META, avaliacao_id: av.data.id,
      componente: 'ideb', ano_escolar: 9, indicador: 'ideb', valor_meta: v,
    }, { onConflict: 'municipio_id,escola_id,ano_letivo,avaliacao_id,componente,ano_escolar,indicador' })
    setSalvando(false)
    if (error) return setErro(mensagemErro(error))
    onFechar(true)
  }
  return (
    <Dialog open onOpenChange={(a) => !a && onFechar(false)}>
      <DialogContent className="sm:max-w-sm">
        <DialogHeader>
          <DialogTitle>Meta do IDEB {ANO_META}</DialogTitle>
          <DialogDescription>{escola.nome} · 9º ano</DialogDescription>
        </DialogHeader>
        <form onSubmit={salvar} className="grid gap-3">
          <Campo rotulo="Meta"><Input name="meta" required inputMode="decimal" defaultValue={escola.meta ?? ''} placeholder="Ex.: 5,2" autoFocus /></Campo>
          <ErroForm>{erro}</ErroForm>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onFechar(false)}>Cancelar</Button>
            <Button type="submit" disabled={salvando}>{salvando ? 'Salvando…' : 'Salvar'}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}

// O que já foi lançado (por escola, avaliação, componente e ano), com opção de apagar
function Lancamentos({ linhas, escolas, podeExcluir }: { linhas: ResultadoHabilidade[]; escolas: { id: string; nome: string }[]; podeExcluir: (escola: string) => boolean }) {
  const qc = useQueryClient()
  const [erro, setErro] = useState<string | null>(null)
  const [confirmar, setConfirmar] = useState<string | null>(null) // apagar pede um segundo clique
  const nome = new Map(escolas.map((e) => [e.id, e.nome]))
  const grupos = new Map<string, { r: ResultadoHabilidade; n: number }>()
  for (const r of linhas) {
    const k = `${chaveEdicao(r)}|${r.escola_id}|${r.componente}|${r.ano_escolar}`
    const g = grupos.get(k)
    if (g) g.n += 1
    else grupos.set(k, { r, n: 1 })
  }
  const lista = [...grupos.values()].sort((a, b) => b.r.atualizado_em.localeCompare(a.r.atualizado_em)).slice(0, 30)

  async function apagar(r: ResultadoHabilidade) {
    const { error } = await supabase.from('habilidades_resultados').delete()
      .match({ escola_id: r.escola_id, ano_letivo: r.ano_letivo, avaliacao: r.avaliacao, edicao: r.edicao, componente: r.componente, ano_escolar: r.ano_escolar })
    if (error) return setErro(mensagemErro(error))
    await qc.invalidateQueries({ queryKey: ['habilidades'] })
  }

  return (
    <Painel className="mt-5" titulo="Lançamentos recentes" descricao="Para corrigir, lance de novo com o mesmo nome: os valores são substituídos.">
      <ErroForm>{erro}</ErroForm>
      <ul className="divide-y">
        {lista.map(({ r, n }) => (
          <li key={`${r.id}`} className="flex flex-wrap items-center gap-x-3 gap-y-1 py-2.5 text-sm">
            <span className="min-w-48 flex-1 font-medium">{nome.get(r.escola_id) ?? 'Escola'}</span>
            <span className="text-muted-foreground">{r.edicao} · {AVALIACOES_AF[r.avaliacao]} {r.ano_letivo} · {COMPONENTES_AF[r.componente]} · {r.ano_escolar}º ano · {n} hab.</span>
            {podeExcluir(r.escola_id) && (confirmar === r.id ? (
              <Button variant="destructive" size="sm" onClick={() => { setConfirmar(null); void apagar(r) }}>Apagar {n} hab.?</Button>
            ) : (
              <Button variant="ghost" size="icon" className="size-8" aria-label="Apagar lançamento" onClick={() => setConfirmar(r.id)}><Trash2 /></Button>
            ))}
          </li>
        ))}
      </ul>
    </Painel>
  )
}
