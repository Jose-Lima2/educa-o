import { useQueryClient } from '@tanstack/react-query'
import { Upload } from 'lucide-react'
import { useState } from 'react'
import { faixaKpi, Kpi } from '@/components/carta/acompanhamento'
import { AnaliseIA } from '@/components/carta/analise-ia'
import { CabecalhoPagina } from '@/components/carta/cabecalho'
import { Campo, ErroForm, Seletor } from '@/components/carta/campo'
import { fmt } from '@/components/carta/escala'
import { Painel, Vazio } from '@/components/carta/painel'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Skeleton } from '@/components/ui/skeleton'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Textarea } from '@/components/ui/textarea'
import { ANO_LETIVO } from '@/lib/alunos'
import { useEscolasAf } from '@/lib/anos-finais'
import { useMunicipio } from '@/lib/dados'
import { mensagemErro } from '@/lib/erros'
import { podeGerir } from '@/lib/permissoes'
import { COMPONENTES, lerNotas, lerRendimento, notas, PERIODOS, taxas, useRendimento, type RendTurma } from '@/lib/rendimento'
import { useSessao } from '@/lib/sessao'
import { supabase } from '@/lib/supabase'

const ANOS = [ANO_LETIVO, ANO_LETIVO - 1, ANO_LETIVO - 2]
const pct = (v?: number) => (v === undefined ? '—' : `${fmt(v)}%`)
const RUIM = 'font-semibold text-[var(--h-1)]'
// Pontos de atenção (referências usuais de fluxo escolar)
const alerta = { reprovacao: 10, abandono: 2, distorcao: 25, abaixo: 40, media: 6 }

// Variação em pontos percentuais em relação ao mesmo período do ano anterior
function Variacao({ agora, antes, melhorSobe }: { agora?: number; antes?: number; melhorSobe: boolean }) {
  if (agora === undefined || antes === undefined) return null
  const d = agora - antes
  if (Math.abs(d) < 0.05) return <>igual a {ANO_LETIVO - 1}</>
  const bom = d > 0 === melhorSobe
  return <span className={bom ? 'text-[#248a57]' : 'text-[var(--h-1)]'}>{d > 0 ? '+' : '−'}{fmt(Math.abs(d))} p.p. vs. ano anterior</span>
}

// Monitoramento do rendimento escolar: fluxo (aprovação, reprovação, abandono...) e notas por componente
export default function Rendimento() {
  const { claims } = useSessao()
  const escolas = useEscolasAf()
  const [ano, setAno] = useState(ANO_LETIVO)
  const [periodo, setPeriodo] = useState(5)
  const [escola, setEscola] = useState('')
  const [lancar, setLancar] = useState(false)
  const dados = useRendimento([ano, ano - 1])
  const lanca = podeGerir(claims, 'anos_finais') || claims?.papel === 'diretor'

  const daEscola = <T extends { escola_id: string }>(l: T[]) => l.filter((r) => !escola || r.escola_id === escola)
  const turmas = daEscola(dados.data?.turmas ?? [])
  const comps = daEscola(dados.data?.comps ?? [])
  const doPeriodo = (a: number, p = periodo) => turmas.filter((r) => r.ano_letivo === a && r.bimestre === p)
  const t = taxas(doPeriodo(ano))
  const tAntes = taxas(doPeriodo(ano - 1))
  const compsP = comps.filter((r) => r.ano_letivo === ano && r.bimestre === periodo)

  // Linhas da tabela: por escola, ou por turma quando uma escola está escolhida
  const grupos: { id: string; nome: string; l: RendTurma[] }[] = escola
    ? doPeriodo(ano).sort((a, b) => a.turma.localeCompare(b.turma, 'pt-BR')).map((r) => ({ id: r.turma, nome: r.turma, l: [r] }))
    : (escolas.data ?? []).map((e) => ({ id: e.id, nome: e.nome, l: doPeriodo(ano).filter((r) => r.escola_id === e.id) }))

  // Turma × componente com muitos alunos abaixo da média: onde intervir primeiro
  const nomeEscola = new Map((escolas.data ?? []).map((e) => [e.id, e.nome]))
  const intervir = compsP.map((r) => ({ r, abaixo: (r.abaixo_media / r.avaliados) * 100 }))
    .filter((x) => x.abaixo >= alerta.abaixo || (x.r.media != null && Number(x.r.media) < alerta.media))
    .sort((a, b) => b.abaixo - a.abaixo).slice(0, 15)

  const vazio = !doPeriodo(ano).length && !compsP.length

  return (
    <>
      <CabecalhoPagina
        titulo="Rendimento escolar"
        descricao="Aprovação, reprovação, recuperação, abandono, transferência, distorção idade-série e notas por componente curricular."
        filtros={<>
          <Seletor aria-label="Ano letivo" value={ano} onChange={(e) => setAno(+e.target.value)} className="w-28">
            {ANOS.map((a) => <option key={a} value={a}>{a}</option>)}
          </Seletor>
          <Seletor aria-label="Período" value={periodo} onChange={(e) => setPeriodo(+e.target.value)} className="w-44">
            {Object.entries(PERIODOS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </Seletor>
          {lanca && <Button className="h-10 px-5" onClick={() => setLancar(true)}><Upload /> Lançar</Button>}
        </>}
      />
      {(escolas.data?.length ?? 0) > 1 && (
        <Seletor aria-label="Escola" value={escola} onChange={(e) => setEscola(e.target.value)} className="mb-5 w-full sm:w-80">
          <option value="">Todas as escolas</option>
          {escolas.data!.map((e) => <option key={e.id} value={e.id}>{e.nome}</option>)}
        </Seletor>
      )}

      <dl className={faixaKpi}>
        <Kpi rotulo="Aprovação" valor={pct(t?.aprovacao)} nota={<Variacao agora={t?.aprovacao} antes={tAntes?.aprovacao} melhorSobe />} />
        <Kpi rotulo="Reprovação" valor={pct(t?.reprovacao)} nota={<Variacao agora={t?.reprovacao} antes={tAntes?.reprovacao} melhorSobe={false} />} />
        <Kpi rotulo="Abandono" valor={pct(t?.abandono)} nota={<Variacao agora={t?.abandono} antes={tAntes?.abandono} melhorSobe={false} />} />
        <Kpi rotulo="Distorção idade-série" valor={pct(t?.distorcao)} nota={t ? `${t.matriculados} matriculados · ${t.transferidos} transferidos` : undefined} />
      </dl>

      {dados.isLoading ? <Skeleton className="h-80" /> : vazio ? (
        <Vazio titulo={`Nada lançado em ${PERIODOS[periodo]?.toLowerCase()} de ${ano}`}>
          A escola cola da planilha da secretaria escolar os números de cada turma e as notas por componente: os indicadores saem sozinhos.
        </Vazio>
      ) : (
        <div className="grid gap-5">
          <Painel titulo={escola ? 'Por turma' : 'Por escola'} descricao={`${PERIODOS[periodo]} de ${ano}. Em destaque o que pede atenção.`}>
            <div className="-mx-5 overflow-x-auto sm:-mx-6">
              <table className="w-full min-w-[720px] text-sm">
                <thead>
                  <tr className="border-b text-left text-xs text-muted-foreground">
                    <th className="px-5 py-2 font-medium sm:px-6">{escola ? 'Turma' : 'Escola'}</th>
                    {['Matrículas', 'Aprovação', 'Reprovação', 'Recuperação', 'Abandono', 'Transferidos'].map((c) => <th key={c} className="py-2 text-right font-medium">{c}</th>)}
                    <th className="px-5 py-2 text-right font-medium sm:px-6">Distorção</th>
                  </tr>
                </thead>
                <tbody>
                  {grupos.map((g) => {
                    const x = taxas(g.l)
                    return (
                      <tr key={g.id} className="border-b border-border/60">
                        <td className="px-5 py-2.5 font-medium sm:px-6">
                          {escola || !x ? g.nome : <button type="button" className="text-left hover:underline" onClick={() => setEscola(g.id)}>{g.nome}</button>}
                        </td>
                        <td className="py-2.5 text-right tabular-nums">{x?.matriculados ?? '—'}</td>
                        <td className="py-2.5 text-right tabular-nums">{pct(x?.aprovacao)}</td>
                        <td className={`py-2.5 text-right tabular-nums ${x && x.reprovacao >= alerta.reprovacao ? RUIM : ''}`}>{pct(x?.reprovacao)}</td>
                        <td className="py-2.5 text-right tabular-nums">{pct(x?.recuperacao)}</td>
                        <td className={`py-2.5 text-right tabular-nums ${x && x.abandono >= alerta.abandono ? RUIM : ''}`}>{pct(x?.abandono)}</td>
                        <td className="py-2.5 text-right tabular-nums">{x?.transferidos ?? '—'}</td>
                        <td className={`px-5 py-2.5 text-right tabular-nums sm:px-6 ${x && x.distorcao >= alerta.distorcao ? RUIM : ''}`}>{pct(x?.distorcao)}</td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          </Painel>

          <div className="grid grid-cols-1 items-start gap-5 xl:grid-cols-2">
            <Painel titulo="Por componente curricular" descricao="Média e alunos abaixo da média">
              {compsP.length ? (
                <ul className="divide-y">
                  {Object.entries(COMPONENTES).map(([k, nome]) => {
                    const n = notas(compsP.filter((r) => r.componente === k))
                    if (!n) return null
                    return (
                      <li key={k} className="py-2.5">
                        <div className="flex items-baseline gap-3 text-sm">
                          <span className="min-w-0 flex-1 font-medium">{nome}</span>
                          <span className="text-xs text-muted-foreground tabular-nums">média {n.media !== undefined ? fmt(n.media) : '—'}</span>
                          <span className={`w-28 text-right tabular-nums ${n.abaixo >= alerta.abaixo ? RUIM : ''}`}>{fmt(n.abaixo, 0)}% abaixo</span>
                        </div>
                        <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-muted">
                          <div className="h-full rounded-full" style={{ width: `${Math.min(100, n.abaixo)}%`, background: n.abaixo >= alerta.abaixo ? 'var(--h-1)' : 'var(--primary)' }} />
                        </div>
                      </li>
                    )
                  })}
                </ul>
              ) : <p className="text-sm text-muted-foreground">Notas por componente ainda não lançadas neste período.</p>}
            </Painel>

            <Painel titulo="Onde intervir primeiro" descricao={`Turmas com ${alerta.abaixo}% ou mais abaixo da média, ou média menor que ${alerta.media}`}>
              {intervir.length ? (
                <ul className="divide-y">
                  {intervir.map(({ r, abaixo }) => (
                    <li key={`${r.escola_id}${r.turma}${r.componente}`} className="flex items-baseline gap-3 py-2.5 text-sm">
                      <div className="min-w-0 flex-1">
                        <p className="font-medium">{r.turma} · {COMPONENTES[r.componente]}</p>
                        {!escola && <p className="truncate text-xs text-muted-foreground">{nomeEscola.get(r.escola_id)}</p>}
                      </div>
                      <span className="text-xs text-muted-foreground tabular-nums">média {r.media != null ? fmt(Number(r.media)) : '—'}</span>
                      <span className={`w-24 text-right tabular-nums ${RUIM}`}>{fmt(abaixo, 0)}% abaixo</span>
                    </li>
                  ))}
                </ul>
              ) : <p className="text-sm text-muted-foreground">{compsP.length ? 'Nenhuma turma nesse ponto de atenção.' : 'Aparece quando as notas por componente forem lançadas.'}</p>}
            </Painel>
          </div>

          <Painel titulo="Comparação entre períodos" descricao={`${ano} e ${ano - 1}, mesmo recorte de escola`}>
            <div className="-mx-5 overflow-x-auto sm:-mx-6">
              <table className="w-full min-w-[560px] text-sm">
                <thead>
                  <tr className="border-b text-left text-xs text-muted-foreground">
                    <th className="px-5 py-2 font-medium sm:px-6">Período</th>
                    {[ano, ano - 1].flatMap((a) => [`Aprovação ${a}`, `Abandono ${a}`]).map((c) => <th key={c} className="py-2 pr-5 text-right font-medium sm:pr-6">{c}</th>)}
                  </tr>
                </thead>
                <tbody>
                  {Object.entries(PERIODOS).map(([p, nome]) => {
                    const [a, b] = [taxas(doPeriodo(ano, +p)), taxas(doPeriodo(ano - 1, +p))]
                    return (
                      <tr key={p} className={`border-b border-border/60 ${+p === periodo ? 'bg-muted' : ''}`}>
                        <td className="px-5 py-2.5 font-medium sm:px-6">{nome}</td>
                        {[a, b].flatMap((x, i) => [
                          <td key={`a${i}`} className="py-2.5 pr-5 text-right tabular-nums sm:pr-6">{pct(x?.aprovacao)}</td>,
                          <td key={`b${i}`} className="py-2.5 pr-5 text-right tabular-nums sm:pr-6">{pct(x?.abandono)}</td>,
                        ])}
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          </Painel>
        </div>
      )}

      {!vazio && (
        <div className="mt-5">
          <AnaliseIA
            key={`${ano}-${periodo}-${escola}`}
            recurso="rendimento"
            titulo={`Rendimento ${PERIODOS[periodo]} de ${ano}${escola ? ` · ${nomeEscola.get(escola)}` : ' · rede'}`}
            dados={{
              periodo: `${PERIODOS[periodo]} de ${ano}`,
              taxas_em_percentual: t, mesmo_periodo_ano_anterior: tAntes,
              [escola ? 'por_turma' : 'por_escola']: grupos.map((g) => ({ nome: g.nome, ...taxas(g.l) })).filter((g) => 'aprovacao' in g),
              por_componente: Object.entries(COMPONENTES).map(([k, nome]) => ({ componente: nome, ...notas(compsP.filter((r) => r.componente === k)) })).filter((c) => Object.keys(c).length > 1),
              onde_intervir: intervir.map((x) => ({ escola: nomeEscola.get(x.r.escola_id), turma: x.r.turma, componente: COMPONENTES[x.r.componente] ?? x.r.componente, media: x.r.media, abaixo_da_media_pct: Math.round(x.abaixo) })),
            }}
          />
        </div>
      )}

      {lancar && <LancarDialog escolas={escolas.data ?? []} ano={ano} periodo={periodo} onFechar={() => setLancar(false)} />}
    </>
  )
}

const EXEMPLO = {
  turmas: 'Turma\tAno\tMatriculados\tAprovados\tReprovados\tRecuperação\tAbandono\tTransferidos\tDistorção\n9º A\t9\t32\t27\t2\t4\t1\t2\t6',
  notas: 'Turma\tAno\tComponente\tMédia\tAvaliados\tAbaixo da média\n9º A\t9\tMatemática\t5,8\t30\t13',
}

function LancarDialog({ escolas, ano, periodo, onFechar }: { escolas: { id: string; nome: string }[]; ano: number; periodo: number; onFechar: () => void }) {
  const m = useMunicipio().data?.id
  const qc = useQueryClient()
  const [escola, setEscola] = useState(escolas.length === 1 ? escolas[0]!.id : '')
  const [p, setP] = useState(periodo)
  const [a, setA] = useState(ano)
  const [aba, setAba] = useState<'turmas' | 'notas'>('turmas')
  const [texto, setTexto] = useState('')
  const [erro, setErro] = useState<string | null>(null)
  const [salvando, setSalvando] = useState(false)
  const lido = aba === 'turmas' ? lerRendimento(texto) : lerNotas(texto)

  async function salvar() {
    if (!m || !escola || salvando) return
    if (lido.erros.length) return setErro(`Corrija antes de salvar: ${lido.erros.slice(0, 6).join(', ')}${lido.erros.length > 6 ? '…' : ''}. Confira as colunas e se os números somam no máximo o total de matrículas.`)
    setSalvando(true)
    setErro(null)
    const base = { escola_id: escola, municipio_id: m, ano_letivo: a, bimestre: p }
    const { error } = aba === 'turmas'
      ? await supabase.from('rendimento_turmas').upsert(lerRendimento(texto).ok.map((r) => ({ ...base, ...r })))
      : await supabase.from('rendimento_componentes').upsert(lerNotas(texto).ok.map((r) => ({ ...base, ...r })))
    setSalvando(false)
    if (error) return setErro(mensagemErro(error))
    await qc.invalidateQueries({ queryKey: ['rendimento'] })
    onFechar()
  }

  return (
    <Dialog open onOpenChange={(o) => !o && onFechar()}>
      <DialogContent className="max-h-[92svh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>Lançar rendimento</DialogTitle>
          <DialogDescription>Copie as colunas da planilha e cole abaixo. Lançar de novo a mesma turma substitui os números.</DialogDescription>
        </DialogHeader>
        <div className="grid gap-3 sm:grid-cols-3">
          <Campo rotulo="Escola" className="sm:col-span-3">
            <Seletor value={escola} onChange={(e) => setEscola(e.target.value)}>
              {escolas.length > 1 && <option value="" disabled>Escolha a escola</option>}
              {escolas.map((x) => <option key={x.id} value={x.id}>{x.nome}</option>)}
            </Seletor>
          </Campo>
          <Campo rotulo="Ano letivo"><Seletor value={a} onChange={(e) => setA(+e.target.value)}>{ANOS.map((x) => <option key={x} value={x}>{x}</option>)}</Seletor></Campo>
          <Campo rotulo="Período" className="sm:col-span-2"><Seletor value={p} onChange={(e) => setP(+e.target.value)}>{Object.entries(PERIODOS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</Seletor></Campo>
        </div>
        <Tabs value={aba} onValueChange={(v) => { setAba(v as typeof aba); setErro(null) }}>
          <TabsList>
            <TabsTrigger value="turmas">Fluxo por turma</TabsTrigger>
            <TabsTrigger value="notas">Notas por componente</TabsTrigger>
          </TabsList>
        </Tabs>
        <p className="text-xs text-muted-foreground">
          Colunas: {aba === 'turmas' ? 'Turma · Ano · Matriculados · Aprovados · Reprovados · Recuperação · Abandono · Transferidos · Distorção idade-série' : 'Turma · Ano · Componente · Média (0 a 10) · Avaliados · Abaixo da média'}.
          {p < 5 && aba === 'turmas' ? ' No bimestre, "Aprovados" são os alunos com rendimento satisfatório até ali.' : ''}
        </p>
        <Textarea aria-label="Colar da planilha" rows={8} value={texto} onChange={(e) => setTexto(e.target.value)} placeholder={EXEMPLO[aba]} className="font-mono text-xs" />
        <p aria-live="polite" className="text-sm">
          {texto.trim() && <>{lido.ok.length} {lido.ok.length === 1 ? 'linha reconhecida' : 'linhas reconhecidas'}{lido.erros.length ? <span className="text-[var(--h-1)]"> · {lido.erros.length} com problema ({lido.erros.slice(0, 4).join(', ')})</span> : ''}</>}
        </p>
        <ErroForm>{erro}</ErroForm>
        <DialogFooter>
          <Button type="button" variant="outline" onClick={onFechar}>Cancelar</Button>
          <Button type="button" onClick={salvar} disabled={salvando || !escola || !lido.ok.length}>{salvando ? 'Salvando…' : 'Salvar'}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
