import { useQueryClient } from '@tanstack/react-query'
import { AlertTriangle, MessageCircle, Plus, Settings2 } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { faixaKpi, Kpi } from '@/components/carta/acompanhamento'
import { AnaliseIA } from '@/components/carta/analise-ia'
import { CabecalhoPagina } from '@/components/carta/cabecalho'
import { Campo, ErroForm, Seletor } from '@/components/carta/campo'
import { fmt } from '@/components/carta/escala'
import { Painel, Vazio } from '@/components/carta/painel'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/components/ui/sheet'
import { Skeleton } from '@/components/ui/skeleton'
import { Textarea } from '@/components/ui/textarea'
import {
  ACOES, alerta, CORES_ALERTA, MOTIVOS, pctFrequencia, STATUS_CASO, ultimaFrequencia,
  useAlunos, useCasos, useConfig, useFrequencias, useTurmas, type Aluno, type Caso, type Config, type Frequencia,
} from '@/lib/alunos'
import { useEscolasAf } from '@/lib/anos-finais'
import { fmtTel, whatsapp } from '@/lib/comunicacao'
import { useMunicipio } from '@/lib/dados'
import { mensagemErro } from '@/lib/erros'
import { podeGerir } from '@/lib/permissoes'
import { useSessao } from '@/lib/sessao'
import { supabase } from '@/lib/supabase'

const hoje = () => new Date().toISOString().slice(0, 10)
const dataBr = (d: string) => new Date(d + 'T12:00:00').toLocaleDateString('pt-BR')
const diasDesde = (d: string) => Math.max(0, Math.round((Date.now() - new Date(d + 'T12:00:00').getTime()) / 864e5))

// Busca ativa e prevenção da evasão: alertas de infrequência, casos e ações até o retorno
export default function BuscaAtiva() {
  const { claims } = useSessao()
  const qc = useQueryClient()
  const escolas = useEscolasAf()
  const turmas = useTurmas()
  const alunos = useAlunos()
  const freq = useFrequencias()
  const casos = useCasos()
  const config = useConfig().data
  const [escola, setEscola] = useState('')
  const [status, setStatus] = useState('andamento')
  const [aberto, setAberto] = useState<string | null>(null)
  const [ajustar, setAjustar] = useState(false)
  const [erro, setErro] = useState<string | null>(null)
  const gere = podeGerir(claims, 'anos_finais')
  const lanca = gere || claims?.papel === 'diretor'

  const ultima = ultimaFrequencia(freq.data ?? [])
  const aluno = new Map((alunos.data ?? []).map((a) => [a.id, a]))
  const turma = new Map((turmas.data ?? []).map((t) => [t.id, t.nome]))
  const nomeEscola = new Map((escolas.data ?? []).map((e) => [e.id, e.nome]))
  const daEscola = (id: string) => !escola || id === escola
  const lista = (casos.data ?? []).filter((c) => daEscola(c.escola_id))
  const emAndamento = lista.filter((c) => c.status === 'aberto' || c.status === 'em_acompanhamento')
  const comCaso = new Set(emAndamento.map((c) => c.aluno_id))
  // Frequência lançada antes do retorno não vale para alerta nem para "voltou a faltar"
  const retornoDe = new Map(lista.filter((c) => c.status === 'retornou' && c.retorno_em).map((c) => [c.aluno_id, c.retorno_em!]))
  const depoisDoRetorno = (id: string) => { const r = retornoDe.get(id); const f = ultima.get(id); return !r || (!!f && f.atualizado_em.slice(0, 10) > r) }
  const alertas = config ? (alunos.data ?? []).filter((a) => daEscola(a.escola_id))
    .map((a) => ({ a, nivel: alerta(ultima.get(a.id), config) })).filter((x) => x.nivel && !comCaso.has(x.a.id) && depoisDoRetorno(x.a.id))
    .sort((x, y) => (ultima.get(y.a.id)?.faltas_consecutivas ?? 0) - (ultima.get(x.a.id)?.faltas_consecutivas ?? 0)) : []
  const retornaram = lista.filter((c) => c.status === 'retornou')
  // Monitoramento da permanência: voltou e já está faltando de novo
  const recaida = config ? retornaram.filter((c) => depoisDoRetorno(c.aluno_id) && (ultima.get(c.aluno_id)?.faltas_consecutivas ?? 0) >= config.alerta_preventivo) : []
  const visiveis = status === 'andamento' ? emAndamento : lista.filter((c) => c.status === status)
  const casoAberto = lista.find((c) => c.id === aberto) ?? null

  async function abrirCaso(a: Aluno) {
    setErro(null)
    const { data, error } = await supabase.from('busca_ativa').insert({ aluno_id: a.id, municipio_id: a.municipio_id, escola_id: a.escola_id, segmento: 'anos_finais', motivo: 'nao_identificado' }).select('id').single()
    if (error) return setErro(mensagemErro(error))
    await qc.invalidateQueries({ queryKey: ['busca-ativa'] })
    setAberto(data.id)
  }

  // Para a IA: só contagens (sem nomes, telefones ou qualquer dado pessoal de aluno)
  const contar = (chaves: string[]) => chaves.reduce<Record<string, number>>((m, k) => ({ ...m, [k]: (m[k] ?? 0) + 1 }), {})
  const resumoIA = {
    alertas_intervencao: alertas.filter((x) => x.nivel === 'intervencao').length,
    alertas_preventivos: alertas.filter((x) => x.nivel === 'preventivo').length,
    casos_em_andamento: emAndamento.length, retornaram: retornaram.length, voltaram_a_faltar: recaida.length,
    casos_por_motivo: contar(lista.map((c) => c.motivo ?? 'nao_informado')),
    casos_abertos_por_mes: contar(lista.map((c) => c.aberto_em.slice(0, 7))),
    por_escola: escola ? undefined : (escolas.data ?? []).map((e) => {
      const l = lista.filter((c) => c.escola_id === e.id)
      return { escola: e.nome, casos: l.length, em_andamento: l.filter((c) => c.status === 'aberto' || c.status === 'em_acompanhamento').length, retornaram: l.filter((c) => c.status === 'retornou').length }
    }).filter((x) => x.casos),
    criterios: config && { faltas_seguidas_intervencao: config.alerta_intervencao, faltas_seguidas_preventivo: config.alerta_preventivo, frequencia_minima: config.frequencia_minima },
  }
  const nomeTurma = (a?: Aluno) => [a?.turma_id ? turma.get(a.turma_id) : undefined, escola ? undefined : nomeEscola.get(a?.escola_id ?? '')].filter(Boolean).join(' · ')

  return (
    <>
      <CabecalhoPagina
        titulo="Busca ativa"
        descricao="Alunos que estão faltando, contatos com a família, visitas, encaminhamentos e o acompanhamento depois do retorno."
        filtros={gere && <Button variant="outline" className="h-10 px-5" onClick={() => setAjustar(true)}><Settings2 /> Critérios dos alertas</Button>}
      />

      {(escolas.data?.length ?? 0) > 1 && (
        <Seletor aria-label="Escola" value={escola} onChange={(e) => setEscola(e.target.value)} className="mb-5 w-full sm:w-80">
          <option value="">Todas as escolas</option>
          {escolas.data!.map((e) => <option key={e.id} value={e.id}>{e.nome}</option>)}
        </Seletor>
      )}

      <dl className={faixaKpi}>
        <Kpi rotulo="Alerta de intervenção" valor={alertas.filter((x) => x.nivel === 'intervencao').length} nota={config ? `${config.alerta_intervencao}+ faltas seguidas, sem caso aberto` : undefined} />
        <Kpi rotulo="Alerta preventivo" valor={alertas.filter((x) => x.nivel === 'preventivo').length} nota={config ? `${config.alerta_preventivo}+ faltas seguidas ou < ${config.frequencia_minima}%` : undefined} />
        <Kpi rotulo="Casos em andamento" valor={emAndamento.length} />
        <Kpi rotulo="Retornaram à escola" valor={retornaram.length} nota={recaida.length ? `${recaida.length} faltando de novo` : 'acompanhando a permanência'} />
      </dl>
      <ErroForm>{erro}</ErroForm>
      {lista.length > 0 && <div className="mb-5"><AnaliseIA key={escola} recurso="busca_ativa" titulo={`Busca ativa · ${escola ? nomeEscola.get(escola) : 'rede'}`} dados={resumoIA} /></div>}

      {alunos.isLoading || casos.isLoading ? <Skeleton className="h-80" /> : !alunos.data?.length ? (
        <Vazio titulo="Nenhum aluno cadastrado">Importe os alunos e lance a frequência em Alunos e frequência: os alertas aparecem aqui sozinhos.</Vazio>
      ) : (
        <div className="grid grid-cols-1 items-start gap-5 xl:grid-cols-5">
          <Painel className="xl:col-span-2" titulo="Alertas de infrequência" descricao="Pela frequência do último bimestre lançado">
            {alertas.length ? (
              <ul className="divide-y">
                {alertas.slice(0, 40).map(({ a, nivel }) => {
                  const f = ultima.get(a.id)
                  return (
                    <li key={a.id} className="flex items-center gap-3 py-2.5">
                      <span className="size-2.5 shrink-0 rounded-full" style={{ background: CORES_ALERTA[nivel!] }} aria-label={nivel === 'intervencao' ? 'Intervenção' : 'Preventivo'} />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-medium">{a.nome}</p>
                        <p className="truncate text-xs text-muted-foreground">{f?.faltas_consecutivas} faltas seguidas{pctFrequencia(f) !== undefined ? ` · ${fmt(pctFrequencia(f)!)}%` : ''}{nomeTurma(a) ? ` · ${nomeTurma(a)}` : ''}</p>
                      </div>
                      {lanca && <Button size="sm" variant="outline" onClick={() => abrirCaso(a)}>Abrir caso</Button>}
                    </li>
                  )
                })}
              </ul>
            ) : <p className="text-sm text-muted-foreground">Nenhum aluno em alerta sem caso aberto.</p>}
          </Painel>

          <Painel className="xl:col-span-3" titulo="Casos"
            acoes={<Seletor aria-label="Situação" value={status} onChange={(e) => setStatus(e.target.value)} className="h-9 w-52">
              <option value="andamento">Em andamento</option>
              {Object.entries(STATUS_CASO).map(([k, v]) => <option key={k} value={k}>{v.nome}</option>)}
            </Seletor>}>
            {visiveis.length ? (
              <ul className="divide-y">
                {visiveis.map((c) => {
                  const a = aluno.get(c.aluno_id)
                  const ult = [...c.acoes].sort((x, y) => y.data.localeCompare(x.data))[0]
                  const voltou = recaida.includes(c)
                  return (
                    <li key={c.id}>
                      <button type="button" onClick={() => setAberto(c.id)} className="flex w-full items-center gap-3 py-3 text-left hover:bg-muted/50">
                        <span className="h-9 w-1 shrink-0 rounded-full" style={{ background: STATUS_CASO[c.status]?.cor }} aria-hidden />
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-medium">{a?.nome ?? 'Aluno'}{voltou && <span className="ml-2 text-xs font-semibold text-destructive">voltou a faltar</span>}</p>
                          <p className="truncate text-xs text-muted-foreground">
                            {MOTIVOS[c.motivo ?? 'nao_identificado']} · {c.acoes.length} {c.acoes.length === 1 ? 'ação' : 'ações'}{ult ? ` · última: ${ACOES[ult.tipo]?.toLowerCase()} em ${dataBr(ult.data)}` : ''}
                          </p>
                        </div>
                        <span className="text-xs whitespace-nowrap text-muted-foreground tabular-nums">há {diasDesde(c.aberto_em)} d</span>
                      </button>
                    </li>
                  )
                })}
              </ul>
            ) : <p className="text-sm text-muted-foreground">Nenhum caso nesta situação.</p>}
          </Painel>
        </div>
      )}

      <DetalheCaso caso={casoAberto} aluno={casoAberto ? aluno.get(casoAberto.aluno_id) : undefined} turma={nomeTurma(casoAberto ? aluno.get(casoAberto.aluno_id) : undefined)}
        f={casoAberto ? ultima.get(casoAberto.aluno_id) : undefined} voltouAFaltar={!!casoAberto && recaida.includes(casoAberto)} pode={lanca} onFechar={() => setAberto(null)} />
      {ajustar && config && <CriteriosDialog atual={config} onFechar={() => setAjustar(false)} />}
    </>
  )
}

function DetalheCaso({ caso, aluno, turma, f, voltouAFaltar, pode, onFechar }: { caso: Caso | null; aluno?: Aluno; turma: string; f?: Frequencia; voltouAFaltar: boolean; pode: boolean; onFechar: () => void }) {
  const qc = useQueryClient()
  const [erro, setErro] = useState<string | null>(null)
  const [salvando, setSalvando] = useState(false)
  const pct = pctFrequencia(f)

  async function mudar(campos: { status?: string; motivo?: string }) {
    if (!caso) return
    setErro(null)
    const extra = campos.status === 'retornou' ? { retorno_em: hoje() } : campos.status === 'encerrado' ? { encerrado_em: hoje() } : {}
    const { error } = await supabase.from('busca_ativa').update({ ...campos, ...extra }).eq('id', caso.id)
    if (error) return setErro(mensagemErro(error))
    await qc.invalidateQueries({ queryKey: ['busca-ativa'] })
  }

  async function registrar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (!caso || salvando) return
    const form = e.currentTarget
    const d = new FormData(form)
    setSalvando(true)
    const tipo = String(d.get('tipo'))
    const { error } = await supabase.from('busca_ativa_acoes').insert({
      caso_id: caso.id, municipio_id: caso.municipio_id, escola_id: caso.escola_id, segmento: caso.segmento,
      tipo, data: String(d.get('data')), descricao: String(d.get('descricao')).trim(),
    })
    setSalvando(false)
    if (error) return setErro(mensagemErro(error))
    form.reset()
    // Registrar o retorno já atualiza a situação do caso
    if (tipo === 'retorno' && caso.status !== 'retornou') await mudar({ status: 'retornou' })
    await qc.invalidateQueries({ queryKey: ['busca-ativa'] })
  }

  return (
    <Sheet open={!!caso} onOpenChange={(a) => !a && onFechar()}>
      <SheetContent className="w-full overflow-y-auto sm:max-w-lg">
        {caso && <>
          <SheetHeader>
            <SheetTitle>{aluno?.nome ?? 'Aluno'}</SheetTitle>
            <SheetDescription>{turma || 'Sem turma'} · caso aberto em {dataBr(caso.aberto_em)}{caso.retorno_em ? ` · retornou em ${dataBr(caso.retorno_em)}` : ''}</SheetDescription>
          </SheetHeader>
          <div className="grid gap-5 px-4 pb-6">
            <dl className="grid grid-cols-3 gap-3 rounded-xl bg-muted p-3 text-sm">
              <div><dt className="text-xs text-muted-foreground">Faltas seguidas</dt><dd className="font-semibold tabular-nums">{f?.faltas_consecutivas ?? '—'}</dd></div>
              <div><dt className="text-xs text-muted-foreground">Frequência</dt><dd className="font-semibold tabular-nums">{pct !== undefined ? `${fmt(pct)}%` : '—'}</dd></div>
              <div><dt className="text-xs text-muted-foreground">Bimestre</dt><dd className="font-semibold">{f ? `${f.bimestre}º` : '—'}</dd></div>
            </dl>
            {aluno?.telefone_responsavel && (
              <a href={whatsapp(aluno.telefone_responsavel)} target="_blank" rel="noreferrer" className="inline-flex items-center gap-2 text-sm font-medium text-primary hover:underline">
                <MessageCircle className="size-4" /> {aluno.responsavel ?? 'Responsável'} · {fmtTel(aluno.telefone_responsavel)}
              </a>
            )}
            {voltouAFaltar && f && (
              <p className="flex items-center gap-2 rounded-xl bg-[color-mix(in_srgb,var(--h-1),white_85%)] px-3 py-2 text-sm"><AlertTriangle className="size-4 shrink-0" /> Depois do retorno, já soma {f.faltas_consecutivas} faltas seguidas.</p>
            )}

            <div className="grid grid-cols-2 gap-3">
              <Campo rotulo="Situação">
                <Seletor value={caso.status} disabled={!pode} onChange={(e) => mudar({ status: e.target.value })}>
                  {Object.entries(STATUS_CASO).map(([k, v]) => <option key={k} value={k}>{v.nome}</option>)}
                </Seletor>
              </Campo>
              <Campo rotulo="Motivo da ausência">
                <Seletor value={caso.motivo ?? 'nao_identificado'} disabled={!pode} onChange={(e) => mudar({ motivo: e.target.value })}>
                  {Object.entries(MOTIVOS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                </Seletor>
              </Campo>
            </div>

            <div>
              <p className="mb-2 text-sm font-semibold">Ações realizadas</p>
              {caso.acoes.length ? (
                <ol className="grid gap-3 border-l pl-4">
                  {[...caso.acoes].sort((x, y) => y.data.localeCompare(x.data) || y.criado_em.localeCompare(x.criado_em)).map((a) => (
                    <li key={a.id} className="text-sm">
                      <p className="font-medium">{ACOES[a.tipo]} <span className="font-normal text-muted-foreground">· {dataBr(a.data)}</span></p>
                      <p className="whitespace-pre-line text-muted-foreground">{a.descricao}</p>
                    </li>
                  ))}
                </ol>
              ) : <p className="text-sm text-muted-foreground">Nenhuma ação registrada ainda.</p>}
            </div>

            {pode && (
              <form onSubmit={registrar} className="grid grid-cols-2 gap-3 border-t pt-4">
                <Campo rotulo="Ação">
                  <Seletor name="tipo" defaultValue="contato_familia">
                    {Object.entries(ACOES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                  </Seletor>
                </Campo>
                <Campo rotulo="Data"><Input name="data" type="date" required defaultValue={hoje()} max={hoje()} /></Campo>
                <Campo rotulo="O que foi feito e o resultado" className="col-span-2">
                  <Textarea name="descricao" required minLength={2} maxLength={1000} rows={3} placeholder="Ex.: Ligação para a mãe; aluno está trabalhando na roça, combinamos visita na quinta." />
                </Campo>
                <div className="col-span-2 flex justify-end"><Button type="submit" disabled={salvando}><Plus /> {salvando ? 'Salvando…' : 'Registrar ação'}</Button></div>
              </form>
            )}
            <ErroForm>{erro}</ErroForm>
          </div>
        </>}
      </SheetContent>
    </Sheet>
  )
}

function CriteriosDialog({ atual, onFechar }: { atual: Config; onFechar: () => void }) {
  const m = useMunicipio().data?.id
  const qc = useQueryClient()
  const [erro, setErro] = useState<string | null>(null)
  async function salvar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const f = new FormData(e.currentTarget)
    const v = { alerta_preventivo: Number(f.get('p')), alerta_intervencao: Number(f.get('i')), frequencia_minima: Number(f.get('min')) }
    if (v.alerta_intervencao < v.alerta_preventivo) return setErro('O alerta de intervenção precisa de pelo menos tantas faltas quanto o preventivo.')
    const { error } = await supabase.from('busca_ativa_config').upsert({ municipio_id: m!, segmento: 'anos_finais', ...v })
    if (error) return setErro(mensagemErro(error))
    await qc.invalidateQueries({ queryKey: ['busca-config'] })
    onFechar()
  }
  return (
    <Dialog open onOpenChange={(a) => !a && onFechar()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Critérios dos alertas</DialogTitle>
          <DialogDescription>Ajuste conforme o protocolo oficial da rede. Vale para todas as escolas do 6º ao 9º.</DialogDescription>
        </DialogHeader>
        <form onSubmit={salvar} className="grid gap-3">
          <Campo rotulo="Alerta preventivo: faltas seguidas"><Input name="p" type="number" required min={1} max={60} defaultValue={atual.alerta_preventivo} /></Campo>
          <Campo rotulo="Alerta de intervenção: faltas seguidas"><Input name="i" type="number" required min={1} max={60} defaultValue={atual.alerta_intervencao} /></Campo>
          <Campo rotulo="Frequência mínima (%)" dica="Abaixo disso o aluno entra no alerta preventivo"><Input name="min" type="number" required min={1} max={100} defaultValue={atual.frequencia_minima} /></Campo>
          <ErroForm>{erro}</ErroForm>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onFechar}>Cancelar</Button>
            <Button type="submit">Salvar</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
