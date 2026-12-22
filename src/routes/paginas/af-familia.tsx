import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Plus } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { faixaKpi, Kpi } from '@/components/carta/acompanhamento'
import { CabecalhoPagina } from '@/components/carta/cabecalho'
import { Campo, ErroForm, Seletor } from '@/components/carta/campo'
import { fmt } from '@/components/carta/escala'
import { Painel, Vazio } from '@/components/carta/painel'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Skeleton } from '@/components/ui/skeleton'
import { Textarea } from '@/components/ui/textarea'
import { ANO_LETIVO, useAlunos, useTurmas } from '@/lib/alunos'
import { useEscolasAf } from '@/lib/anos-finais'
import { useMunicipio } from '@/lib/dados'
import type { Tables } from '@/lib/database.types'
import { mensagemErro } from '@/lib/erros'
import { podeGerir } from '@/lib/permissoes'
import { useSessao } from '@/lib/sessao'
import { supabase } from '@/lib/supabase'

type Registro = Tables<'familia_registros'>
const TIPOS: Record<string, string> = {
  reuniao: 'Reunião de pais', convocacao: 'Convocação individual', atendimento: 'Atendimento à família',
  projeto: 'Projeto com as famílias', contato: 'Tentativa de contato', encaminhamento: 'Encaminhamento',
}
const COLETIVOS = ['reuniao', 'projeto']
const taxa = (l: Registro[]) => {
  const c = l.filter((r) => COLETIVOS.includes(r.tipo) && r.esperados)
  const esp = c.reduce((a, r) => a + (r.esperados ?? 0), 0)
  return esp ? (c.reduce((a, r) => a + (r.presentes ?? 0), 0) / esp) * 100 : undefined
}

// Participação familiar: reuniões e projetos (presença por turma) e atendimentos individuais
export default function ParticipacaoFamiliar() {
  const { claims } = useSessao()
  const m = useMunicipio().data?.id
  const escolas = useEscolasAf()
  const turmas = useTurmas()
  const [escola, setEscola] = useState('')
  const [novo, setNovo] = useState(false)
  const lanca = podeGerir(claims, 'anos_finais') || claims?.papel === 'diretor'
  const registros = useQuery({
    queryKey: ['familia', m], enabled: !!m,
    queryFn: async () => {
      const { data, error } = await supabase.from('familia_registros').select('*').eq('municipio_id', m!).eq('segmento', 'anos_finais')
        .gte('data', `${ANO_LETIVO}-01-01`).order('data', { ascending: false }).limit(2000)
      if (error) throw error
      return data
    },
  })
  const lista = (registros.data ?? []).filter((r) => !escola || r.escola_id === escola)
  const nomeEscola = new Map((escolas.data ?? []).map((e) => [e.id, e.nome]))
  const turmaDe = new Map((turmas.data ?? []).map((t) => [t.id, t]))
  const geral = taxa(lista)
  // Por escola ou, com uma escola escolhida, por turma
  const grupos = escola
    ? (turmas.data ?? []).filter((t) => t.escola_id === escola).map((t) => ({ id: t.id, nome: t.nome, l: lista.filter((r) => r.turma_id === t.id) }))
    : (escolas.data ?? []).map((e) => ({ id: e.id, nome: e.nome, l: lista.filter((r) => r.escola_id === e.id) }))

  return (
    <>
      <CabecalhoPagina
        titulo="Participação familiar"
        descricao="Presença dos responsáveis nas reuniões e projetos, convocações, atendimentos, tentativas de contato e encaminhamentos."
        filtros={lanca && <Button className="h-10 px-5" onClick={() => setNovo(true)}><Plus /> Registrar</Button>}
      />
      {(escolas.data?.length ?? 0) > 1 && (
        <Seletor aria-label="Escola" value={escola} onChange={(e) => setEscola(e.target.value)} className="mb-5 w-full sm:w-80">
          <option value="">Todas as escolas</option>
          {escolas.data!.map((e) => <option key={e.id} value={e.id}>{e.nome}</option>)}
        </Seletor>
      )}

      <dl className={faixaKpi}>
        <Kpi rotulo="Presença das famílias" valor={geral !== undefined ? `${fmt(geral, 0)}%` : '—'} nota="reuniões e projetos do ano" />
        <Kpi rotulo="Reuniões e projetos" valor={lista.filter((r) => COLETIVOS.includes(r.tipo)).length} />
        <Kpi rotulo="Atendimentos e convocações" valor={lista.filter((r) => r.tipo === 'atendimento' || r.tipo === 'convocacao').length} />
        <Kpi rotulo="Contatos e encaminhamentos" valor={lista.filter((r) => r.tipo === 'contato' || r.tipo === 'encaminhamento').length} />
      </dl>

      {registros.isLoading ? <Skeleton className="h-80" /> : !lista.length ? (
        <Vazio titulo="Nada registrado neste ano">Registre a reunião de pais com quantos responsáveis eram esperados e quantos vieram: o sistema calcula a participação por turma e por escola.</Vazio>
      ) : (
        <div className="grid grid-cols-1 items-start gap-5 xl:grid-cols-5">
          <Painel className="xl:col-span-2" titulo={escola ? 'Presença por turma' : 'Presença por escola'} descricao="Responsáveis presentes ÷ esperados">
            <ul className="divide-y">
              {grupos.map((g) => {
                const t = taxa(g.l)
                return (
                  <li key={g.id} className="py-2.5">
                    <div className="flex items-baseline gap-3 text-sm">
                      <span className="min-w-0 flex-1 truncate font-medium">{g.nome}</span>
                      <span className="font-semibold tabular-nums">{t !== undefined ? `${fmt(t, 0)}%` : '—'}</span>
                    </div>
                    <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-muted">
                      <div className="h-full rounded-full bg-primary" style={{ width: `${t ?? 0}%` }} />
                    </div>
                  </li>
                )
              })}
            </ul>
          </Painel>
          <Painel className="xl:col-span-3" titulo="Registros recentes">
            <ul className="divide-y">
              {lista.slice(0, 40).map((r) => (
                <li key={r.id} className="py-2.5 text-sm">
                  <div className="flex items-baseline gap-3">
                    <span className="min-w-0 flex-1 font-medium">{r.titulo}</span>
                    {r.esperados ? <span className="tabular-nums text-muted-foreground">{r.presentes ?? 0}/{r.esperados}</span> : null}
                  </div>
                  <p className="text-xs text-muted-foreground">
                    {TIPOS[r.tipo]} · {new Date(r.data + 'T12:00:00').toLocaleDateString('pt-BR')}
                    {r.turma_id ? ` · ${turmaDe.get(r.turma_id)?.nome ?? ''}` : ''}{escola ? '' : ` · ${nomeEscola.get(r.escola_id) ?? ''}`}
                  </p>
                  {r.resultado && <p className="mt-0.5 text-xs whitespace-pre-line">{r.resultado}</p>}
                </li>
              ))}
            </ul>
          </Painel>
        </div>
      )}

      {novo && <RegistroDialog escolas={escolas.data ?? []} onFechar={() => setNovo(false)} />}
    </>
  )
}

function RegistroDialog({ escolas, onFechar }: { escolas: { id: string; nome: string }[]; onFechar: () => void }) {
  const m = useMunicipio().data?.id
  const qc = useQueryClient()
  const turmas = useTurmas().data ?? []
  const alunos = useAlunos().data ?? []
  const [escola, setEscola] = useState(escolas.length === 1 ? escolas[0]!.id : '')
  const [turma, setTurma] = useState('')
  const [tipo, setTipo] = useState('reuniao')
  const [erro, setErro] = useState<string | null>(null)
  const [salvando, setSalvando] = useState(false)
  const coletivo = COLETIVOS.includes(tipo)

  async function salvar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (salvando) return
    const f = new FormData(e.currentTarget)
    const num = (k: string) => { const v = String(f.get(k) ?? '').trim(); return v ? Number(v) : null }
    const esperados = num('esperados'), presentes = num('presentes')
    if (esperados !== null && presentes !== null && presentes > esperados) return setErro('Presentes não pode passar de esperados.')
    const aluno = String(f.get('aluno') ?? '') || null
    setSalvando(true)
    const { error } = await supabase.from('familia_registros').insert({
      municipio_id: m!, escola_id: escola, segmento: 'anos_finais', turma_id: turma || null, aluno_id: aluno, tipo,
      data: String(f.get('data')), titulo: String(f.get('titulo')).trim(), esperados, presentes, resultado: String(f.get('resultado') ?? '').trim() || null,
    })
    setSalvando(false)
    if (error) return setErro(mensagemErro(error))
    await qc.invalidateQueries({ queryKey: ['familia'] })
    onFechar()
  }

  return (
    <Dialog open onOpenChange={(a) => !a && onFechar()}>
      <DialogContent className="max-h-[92svh] overflow-y-auto sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>Registrar participação da família</DialogTitle>
          <DialogDescription>Reunião ou projeto: informe esperados e presentes. Atendimento, convocação ou contato: escolha o aluno.</DialogDescription>
        </DialogHeader>
        <form onSubmit={salvar} className="grid gap-3 sm:grid-cols-2">
          <Campo rotulo="Escola" className="sm:col-span-2">
            <Seletor required value={escola} onChange={(e) => { setEscola(e.target.value); setTurma('') }}>
              {escolas.length > 1 && <option value="" disabled>Escolha a escola</option>}
              {escolas.map((x) => <option key={x.id} value={x.id}>{x.nome}</option>)}
            </Seletor>
          </Campo>
          <Campo rotulo="Tipo">
            <Seletor value={tipo} onChange={(e) => setTipo(e.target.value)}>
              {Object.entries(TIPOS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </Seletor>
          </Campo>
          <Campo rotulo="Data"><Input name="data" type="date" required defaultValue={new Date().toISOString().slice(0, 10)} /></Campo>
          <Campo rotulo="Título" className="sm:col-span-2"><Input name="titulo" required minLength={2} maxLength={160} placeholder={coletivo ? 'Ex.: Reunião de pais do 1º bimestre' : 'Ex.: Conversa sobre as faltas'} /></Campo>
          <Campo rotulo="Turma" dica={coletivo ? 'Vazio = toda a escola' : undefined}>
            <Seletor value={turma} onChange={(e) => setTurma(e.target.value)}>
              <option value="">{coletivo ? 'Toda a escola' : 'Qualquer turma'}</option>
              {turmas.filter((t) => t.escola_id === escola).map((t) => <option key={t.id} value={t.id}>{t.nome}</option>)}
            </Seletor>
          </Campo>
          {coletivo ? <>
            <div className="hidden sm:block" />
            <Campo rotulo="Responsáveis esperados"><Input name="esperados" type="number" min={0} max={5000} required /></Campo>
            <Campo rotulo="Presentes"><Input name="presentes" type="number" min={0} max={5000} required /></Campo>
          </> : (
            <Campo rotulo="Aluno">
              <Seletor name="aluno" defaultValue="">
                <option value="">Não se aplica</option>
                {alunos.filter((a) => a.escola_id === escola && (!turma || a.turma_id === turma)).map((a) => <option key={a.id} value={a.id}>{a.nome}</option>)}
              </Seletor>
            </Campo>
          )}
          <Campo rotulo="Resultado / encaminhamento" className="sm:col-span-2"><Textarea name="resultado" rows={3} maxLength={1000} /></Campo>
          <div className="sm:col-span-2"><ErroForm>{erro}</ErroForm></div>
          <DialogFooter className="sm:col-span-2">
            <Button type="button" variant="outline" onClick={onFechar}>Cancelar</Button>
            <Button type="submit" disabled={salvando || !escola}>{salvando ? 'Salvando…' : 'Registrar'}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
