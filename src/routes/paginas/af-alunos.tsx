import { useQueryClient } from '@tanstack/react-query'
import { CalendarCheck, MessageCircle, Search, Upload } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { faixaKpi, Kpi } from '@/components/carta/acompanhamento'
import { CabecalhoPagina } from '@/components/carta/cabecalho'
import { Campo, ErroForm, Seletor } from '@/components/carta/campo'
import { fmt, fmtInt } from '@/components/carta/escala'
import { Painel, Vazio } from '@/components/carta/painel'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Skeleton } from '@/components/ui/skeleton'
import { Textarea } from '@/components/ui/textarea'
import {
  alerta, ANO_LETIVO, CORES_ALERTA, lerAlunos, lerFrequencia, pctFrequencia, TURNOS, ultimaFrequencia,
  useAlunos, useConfig, useFrequencias, useTurmas, type Aluno, type Frequencia,
} from '@/lib/alunos'
import { useEscolasAf } from '@/lib/anos-finais'
import { fmtTel, whatsapp } from '@/lib/comunicacao'
import { mensagemErro } from '@/lib/erros'
import { podeGerir } from '@/lib/permissoes'
import { useSessao } from '@/lib/sessao'
import { supabase } from '@/lib/supabase'

// Alunos do 6º ao 9º por turma, com a frequência do último bimestre lançado
export default function AlunosAnosFinais() {
  const { claims } = useSessao()
  const escolas = useEscolasAf()
  const turmas = useTurmas()
  const alunos = useAlunos()
  const freq = useFrequencias()
  const config = useConfig().data
  const [escola, setEscola] = useState('')
  const [turma, setTurma] = useState('')
  const [turno, setTurno] = useState('')
  const [busca, setBusca] = useState('')
  const [dialogo, setDialogo] = useState<'alunos' | 'frequencia' | null>(null)
  const lanca = podeGerir(claims, 'anos_finais') || claims?.papel === 'diretor'

  const ultima = ultimaFrequencia(freq.data ?? [])
  const turmaDe = new Map((turmas.data ?? []).map((t) => [t.id, t]))
  const nomeEscola = new Map((escolas.data ?? []).map((e) => [e.id, e.nome]))
  const termo = busca.trim().toLocaleLowerCase('pt-BR')
  const lista = (alunos.data ?? []).filter((a) => (!escola || a.escola_id === escola) && (!turma || a.turma_id === turma)
    && (!turno || turmaDe.get(a.turma_id ?? '')?.turno === turno) && (!termo || a.nome.toLocaleLowerCase('pt-BR').includes(termo)))
  const comFreq = lista.map((a) => ultima.get(a.id)).filter((f) => f?.aulas)
  const freqMedia = comFreq.length ? comFreq.reduce((s, f) => s + pctFrequencia(f)!, 0) / comFreq.length : undefined
  const emAlerta = config ? lista.filter((a) => alerta(ultima.get(a.id), config)).length : 0
  const turmasFiltro = (turmas.data ?? []).filter((t) => !escola || t.escola_id === escola)

  return (
    <>
      <CabecalhoPagina
        titulo="Alunos e frequência"
        descricao={`Alunos do 6º ao 9º ano por turma, com a frequência do último bimestre lançado (${ANO_LETIVO}).`}
        filtros={lanca && <>
          <Button variant="outline" className="h-10 px-5" onClick={() => setDialogo('alunos')}><Upload /> Importar alunos</Button>
          <Button className="h-10 px-5" onClick={() => setDialogo('frequencia')}><CalendarCheck /> Lançar frequência</Button>
        </>}
      />

      <div className="mb-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
        {(escolas.data?.length ?? 0) > 1 && (
          <Seletor aria-label="Escola" value={escola} onChange={(e) => { setEscola(e.target.value); setTurma('') }} className="col-span-2 lg:col-span-1">
            <option value="">Todas as escolas</option>
            {escolas.data!.map((e) => <option key={e.id} value={e.id}>{e.nome}</option>)}
          </Seletor>
        )}
        <Seletor aria-label="Turma" value={turma} onChange={(e) => setTurma(e.target.value)}>
          <option value="">Todas as turmas</option>
          {turmasFiltro.map((t) => <option key={t.id} value={t.id}>{t.nome}{escola ? '' : ` · ${nomeEscola.get(t.escola_id) ?? ''}`}</option>)}
        </Seletor>
        <Seletor aria-label="Turno" value={turno} onChange={(e) => setTurno(e.target.value)}>
          <option value="">Todos os turnos</option>
          {Object.entries(TURNOS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </Seletor>
        <label className="relative col-span-2 lg:col-span-1">
          <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="Buscar aluno" className="h-10 pl-9" aria-label="Buscar aluno" />
        </label>
      </div>

      <dl className={faixaKpi}>
        <Kpi rotulo="Alunos" valor={fmtInt(lista.length)} />
        <Kpi rotulo="Turmas" valor={escola || !turma ? turmasFiltro.length : 1} />
        <Kpi rotulo="Frequência média" valor={freqMedia !== undefined ? `${fmt(freqMedia)}%` : '—'} nota={freqMedia !== undefined ? 'último bimestre lançado' : 'sem aulas previstas lançadas'} />
        <Kpi rotulo="Em alerta" valor={emAlerta} nota={config ? `${config.alerta_preventivo}+ faltas seguidas ou < ${config.frequencia_minima}%` : undefined} />
      </dl>

      {alunos.isLoading ? <Skeleton className="h-80" /> : !alunos.data?.length ? (
        <Vazio titulo="Nenhum aluno cadastrado">
          Importe da planilha da secretaria escolar: nome, código, ano, turma, turno, responsável e telefone. É feito uma vez; depois a escola só lança a frequência.
        </Vazio>
      ) : (
        <Painel titulo={`${fmtInt(lista.length)} ${lista.length === 1 ? 'aluno' : 'alunos'}`} descricao={lista.length > 300 ? 'Mostrando os 300 primeiros; use os filtros para achar os demais.' : undefined}>
          <div className="-mx-5 overflow-x-auto sm:-mx-6">
            <table className="w-full min-w-[720px] text-sm">
              <thead>
                <tr className="border-b text-left text-xs text-muted-foreground">
                  <th className="px-5 py-2 font-medium sm:px-6">Aluno</th>
                  <th className="py-2 font-medium">Turma</th>
                  <th className="py-2 text-right font-medium">Frequência</th>
                  <th className="py-2 text-right font-medium">Faltas seguidas</th>
                  <th className="px-5 py-2 font-medium sm:px-6">Responsável</th>
                </tr>
              </thead>
              <tbody>
                {lista.slice(0, 300).map((a) => <LinhaAluno key={a.id} aluno={a} turma={turmaDe.get(a.turma_id ?? '')?.nome} escola={escola ? undefined : nomeEscola.get(a.escola_id)} f={ultima.get(a.id)} nivel={config ? alerta(ultima.get(a.id), config) : null} />)}
              </tbody>
            </table>
          </div>
        </Painel>
      )}

      {dialogo === 'alunos' && <ImportarAlunos escolas={escolas.data ?? []} onFechar={() => setDialogo(null)} />}
      {dialogo === 'frequencia' && <LancarFrequencia escolas={escolas.data ?? []} alunos={alunos.data ?? []} onFechar={() => setDialogo(null)} />}
    </>
  )
}

function LinhaAluno({ aluno: a, turma, escola, f, nivel }: { aluno: Aluno; turma?: string; escola?: string; f?: Frequencia; nivel: 'intervencao' | 'preventivo' | null }) {
  const pct = pctFrequencia(f)
  return (
    <tr className="border-b border-border/60 last:border-0">
      <td className="px-5 py-2.5 sm:px-6">
        <p className="font-medium">{a.nome}</p>
        {escola && <p className="text-xs text-muted-foreground">{escola}</p>}
      </td>
      <td className="py-2.5 whitespace-nowrap">{turma ?? '—'}</td>
      <td className="py-2.5 text-right tabular-nums">{pct !== undefined ? `${fmt(pct)}%` : '—'}</td>
      <td className="py-2.5 text-right tabular-nums">
        <span className="inline-flex items-center gap-1.5">
          {nivel && <span className="size-2 rounded-full" style={{ background: CORES_ALERTA[nivel] }} aria-label={nivel === 'intervencao' ? 'Alerta de intervenção' : 'Alerta preventivo'} />}
          {f ? f.faltas_consecutivas : '—'}
        </span>
      </td>
      <td className="px-5 py-2.5 sm:px-6">
        {a.telefone_responsavel ? (
          <a href={whatsapp(a.telefone_responsavel)} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-primary hover:underline">
            <MessageCircle className="size-3.5" /> {a.responsavel ?? fmtTel(a.telefone_responsavel)}
          </a>
        ) : <span className="text-muted-foreground">{a.responsavel ?? '—'}</span>}
      </td>
    </tr>
  )
}

function SeletorEscola({ escolas }: { escolas: { id: string; nome: string }[] }) {
  return (
    <Campo rotulo="Escola">
      <Seletor name="escola" required defaultValue={escolas.length === 1 ? escolas[0]!.id : ''}>
        {escolas.length > 1 && <option value="" disabled>Escolha a escola</option>}
        {escolas.map((e) => <option key={e.id} value={e.id}>{e.nome}</option>)}
      </Seletor>
    </Campo>
  )
}

// Cadastro de uma vez: cola as colunas da planilha da secretaria escolar
function ImportarAlunos({ escolas, onFechar }: { escolas: { id: string; nome: string }[]; onFechar: () => void }) {
  const { claims } = useSessao()
  const qc = useQueryClient()
  const [texto, setTexto] = useState('')
  const [erro, setErro] = useState<string | null>(null)
  const [salvando, setSalvando] = useState(false)
  const lidos = lerAlunos(texto)

  async function salvar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (salvando) return
    if (!lidos.ok.length) return setErro('Cole ao menos um aluno.')
    if (lidos.erros.length) return setErro(`Confira: ${lidos.erros.slice(0, 5).join(', ')} (nome, código, ano de 6 a 9 e turma são obrigatórios).`)
    const escola = String(new FormData(e.currentTarget).get('escola'))
    const m = claims!.municipioId!
    setSalvando(true)
    // 1) turmas (cria as que faltam)
    const chaves = new Map(lidos.ok.map((a) => [a.turma, { municipio_id: m, escola_id: escola, ano_letivo: ANO_LETIVO, ano_escolar: a.ano, nome: a.turma, turno: a.turno }]))
    const t = await supabase.from('turmas').upsert([...chaves.values()], { onConflict: 'escola_id,ano_letivo,nome' }).select('id, nome')
    if (t.error) { setSalvando(false); return setErro(mensagemErro(t.error)) }
    const idTurma = new Map(t.data.map((x) => [x.nome, x.id]))
    // 2) alunos (o código identifica: importar de novo atualiza)
    const r = await supabase.from('alunos').upsert(lidos.ok.map((a) => ({
      municipio_id: m, escola_id: escola, codigo: a.codigo, nome: a.nome, ano_escolar_atual: a.ano, turma_id: idTurma.get(a.turma) ?? null,
      responsavel: a.responsavel, telefone_responsavel: a.telefone, ativo: true,
    })), { onConflict: 'municipio_id,codigo' })
    setSalvando(false)
    if (r.error) return setErro(mensagemErro(r.error))
    await Promise.all([qc.invalidateQueries({ queryKey: ['alunos'] }), qc.invalidateQueries({ queryKey: ['turmas'] })])
    onFechar()
  }

  return (
    <Dialog open onOpenChange={(a) => !a && onFechar()}>
      <DialogContent className="max-h-[92svh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>Importar alunos</DialogTitle>
          <DialogDescription>Copie as colunas da planilha nesta ordem: Nome · Código · Ano · Turma · Turno · Responsável · Telefone. Importar de novo atualiza pelo código.</DialogDescription>
        </DialogHeader>
        <form onSubmit={salvar} className="grid gap-3">
          <SeletorEscola escolas={escolas} />
          <Campo rotulo="Linhas da planilha">
            <Textarea value={texto} onChange={(e) => { setTexto(e.target.value); setErro(null) }} rows={9} className="font-mono text-xs" placeholder={'Ana Souza\t2026001\t9\t9º A\tManhã\tMaria Souza\t94991234567'} />
          </Campo>
          <p className="text-xs text-muted-foreground" aria-live="polite">
            {lidos.ok.length} {lidos.ok.length === 1 ? 'aluno reconhecido' : 'alunos reconhecidos'}
            {lidos.erros.length > 0 && <span className="font-semibold text-destructive"> · {lidos.erros.length} com erro</span>}
          </p>
          <ErroForm>{erro}</ErroForm>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onFechar}>Cancelar</Button>
            <Button type="submit" disabled={salvando}>{salvando ? 'Importando…' : 'Importar'}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}

// Frequência do bimestre: código do aluno, faltas, faltas seguidas e aulas previstas
function LancarFrequencia({ escolas, alunos, onFechar }: { escolas: { id: string; nome: string }[]; alunos: Aluno[]; onFechar: () => void }) {
  const qc = useQueryClient()
  const [texto, setTexto] = useState('')
  const [erro, setErro] = useState<string | null>(null)
  const [salvando, setSalvando] = useState(false)
  const lidos = lerFrequencia(texto)

  async function salvar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (salvando) return
    const f = new FormData(e.currentTarget)
    const escola = String(f.get('escola'))
    const bimestre = Number(f.get('bimestre'))
    const aulasPadrao = String(f.get('aulas')).trim() ? Number(f.get('aulas')) : null
    if (!lidos.ok.length) return setErro('Cole ao menos uma linha.')
    if (lidos.erros.length) return setErro(`Confira: ${lidos.erros.slice(0, 5).join(', ')}.`)
    const porCodigo = new Map(alunos.filter((a) => a.escola_id === escola).map((a) => [a.codigo, a]))
    const faltam = lidos.ok.filter((l) => !porCodigo.has(l.codigo)).map((l) => l.codigo)
    if (faltam.length) return setErro(`Códigos que não estão nesta escola: ${faltam.slice(0, 6).join(', ')}${faltam.length > 6 ? '…' : ''}`)
    setSalvando(true)
    const { error } = await supabase.from('frequencias').upsert(lidos.ok.map((l) => {
      const a = porCodigo.get(l.codigo)!
      return {
        aluno_id: a.id, municipio_id: a.municipio_id, escola_id: a.escola_id, segmento: 'anos_finais' as const, ano_letivo: ANO_LETIVO, bimestre,
        faltas: l.faltas, faltas_consecutivas: l.consecutivas, aulas: l.aulas ?? aulasPadrao, atualizado_em: new Date().toISOString(),
      }
    }), { onConflict: 'aluno_id,ano_letivo,bimestre' })
    setSalvando(false)
    if (error) return setErro(mensagemErro(error))
    await qc.invalidateQueries({ queryKey: ['frequencias'] })
    onFechar()
  }

  return (
    <Dialog open onOpenChange={(a) => !a && onFechar()}>
      <DialogContent className="max-h-[92svh] overflow-y-auto sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>Lançar frequência</DialogTitle>
          <DialogDescription>Colunas: Código · Faltas no bimestre · Faltas seguidas (atuais) · Aulas previstas (opcional). Os alertas da busca ativa saem daqui.</DialogDescription>
        </DialogHeader>
        <form onSubmit={salvar} className="grid gap-3 sm:grid-cols-3">
          <div className="sm:col-span-3"><SeletorEscola escolas={escolas} /></div>
          <Campo rotulo="Bimestre">
            <Seletor name="bimestre" defaultValue={String(Math.min(4, Math.floor(new Date().getMonth() / 3) + 1))}>
              {[1, 2, 3, 4].map((b) => <option key={b} value={b}>{b}º bimestre</option>)}
            </Seletor>
          </Campo>
          <Campo rotulo="Aulas previstas" dica="Vale para todas as linhas sem a 4ª coluna" className="sm:col-span-2">
            <Input name="aulas" type="number" min={0} max={400} placeholder="Ex.: 200" />
          </Campo>
          <Campo rotulo="Linhas da planilha" className="sm:col-span-3">
            <Textarea value={texto} onChange={(e) => { setTexto(e.target.value); setErro(null) }} rows={8} className="font-mono text-xs" placeholder={'2026001\t12\t0\n2026002\t31\t6'} />
          </Campo>
          <p className="text-xs text-muted-foreground sm:col-span-3" aria-live="polite">
            {lidos.ok.length} {lidos.ok.length === 1 ? 'linha reconhecida' : 'linhas reconhecidas'}
            {lidos.erros.length > 0 && <span className="font-semibold text-destructive"> · {lidos.erros.length} com erro</span>}
          </p>
          <div className="sm:col-span-3"><ErroForm>{erro}</ErroForm></div>
          <DialogFooter className="sm:col-span-3">
            <Button type="button" variant="outline" onClick={onFechar}>Cancelar</Button>
            <Button type="submit" disabled={salvando}>{salvando ? 'Salvando…' : 'Lançar'}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
