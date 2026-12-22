import { useQueryClient } from '@tanstack/react-query'
import { ArrowLeft, MessageCircle, Pencil } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { Link, useParams } from 'react-router'
import { faixaKpi, Kpi } from '@/components/carta/acompanhamento'
import { CabecalhoPagina } from '@/components/carta/cabecalho'
import { Campo, ErroForm, Seletor } from '@/components/carta/campo'
import { fmt, fmtInt } from '@/components/carta/escala'
import { EvolucaoAf } from '@/components/carta/evolucao-af'
import { GradeHabilidades, LegendaFaixas } from '@/components/carta/habilidades'
import { Painel, Vazio } from '@/components/carta/painel'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Skeleton } from '@/components/ui/skeleton'
import { Textarea } from '@/components/ui/textarea'
import {
  chaveEdicao, COMPONENTES_AF, edicoesAf, evolucaoAf, mapaHabilidades, nomeEdicao, resumoIndicador, valorInd,
  useEscolasAf, useFichas, useHabilidades, useIndicadoresAf, type Ficha,
} from '@/lib/anos-finais'
import { useAlunos, useTurmas } from '@/lib/alunos'
import { fmtTel, NOME_PAPEL, STATUS, useContatos, useTarefas, whatsapp } from '@/lib/comunicacao'
import { useMunicipio, useResultadosEscola } from '@/lib/dados'
import { mensagemErro } from '@/lib/erros'
import { podeLancar } from '@/lib/permissoes'
import { useSessao } from '@/lib/sessao'
import { supabase } from '@/lib/supabase'

// Acompanhamento individual de uma escola do 6º ao 9º (o diretor abre a da própria escola)
export default function EscolaAnosFinais() {
  const { claims } = useSessao()
  const { id: param } = useParams()
  const id = param ?? claims?.escolaId ?? ''
  const escolas = useEscolasAf()
  const alunosCad = useAlunos().data ?? []
  const turmasCad = useTurmas().data ?? []
  const fichas = useFichas()
  const hab = useHabilidades()
  const ind = useIndicadoresAf()
  const ideb = useResultadosEscola('IDEB', { ano: 9 })
  const contatos = (useContatos().data ?? []).filter((c) => c.escola_id === id)
  const tarefas = (useTarefas().data ?? []).filter((t) => t.escola_id === id && t.status !== 'feito')
  const [componente, setComponente] = useState('lingua_portuguesa')
  const [editar, setEditar] = useState(false)

  const escola = escolas.data?.find((e) => e.id === id)
  const ficha = fichas.data?.find((f) => f.escola_id === id)
  // Com alunos cadastrados, os números saem do cadastro (lançado uma vez); senão, da ficha
  const nAlunos = alunosCad.filter((a) => a.escola_id === id).length
  const nTurmas = turmasCad.filter((t) => t.escola_id === id).length
  const linhas = (hab.data ?? []).filter((r) => r.escola_id === id)
  const ultima = edicoesAf(linhas).at(-1)
  const mapa = mapaHabilidades(linhas.filter((r) => ultima && chaveEdicao(r) === ultima.chave && r.componente === componente))
  const historico = (ideb.data ?? []).filter((r) => r.escola.id === id && r.valor !== null).slice(-5)
  const pode = podeLancar(claims, 'anos_finais', id)

  if (escolas.isLoading) return <Skeleton className="h-96" />
  if (!escola) return <Vazio titulo="Escola não encontrada">Ela não atende o 6º ao 9º ou você não tem acesso a ela.</Vazio>

  return (
    <>
      {param && <Link to="/anos-finais/escolas" className="mb-3 inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"><ArrowLeft className="size-3.5" /> Escolas</Link>}
      <CabecalhoPagina
        titulo={escola.nome}
        descricao={`Acompanhamento pedagógico · 6º ao 9º ano${escola.codigo_inep ? ` · INEP ${escola.codigo_inep}` : ''}`}
        filtros={pode && <Button variant="outline" className="h-10 px-5" onClick={() => setEditar(true)}><Pencil /> Editar ficha</Button>}
      />

      <dl className={faixaKpi}>
        <Kpi rotulo="Alunos" valor={nAlunos ? fmtInt(nAlunos) : ficha?.alunos != null ? fmtInt(ficha.alunos) : '—'} nota={nAlunos ? 'cadastrados' : undefined} />
        <Kpi rotulo="Turmas" valor={nTurmas || (ficha?.turmas ?? '—')} />
        <Kpi rotulo="Professores" valor={ficha?.professores ?? '—'} />
        <Kpi rotulo="IDEB 9º ano" valor={historico.at(-1) ? fmt(Number(historico.at(-1)!.valor)) : '—'} nota={historico.at(-1)?.edicao} />
      </dl>

      <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-3">
        <Painel titulo="Equipe gestora">
          <dl className="grid gap-3 text-sm">
            <div><dt className="text-xs text-muted-foreground">Direção</dt><dd className="font-medium">{ficha?.diretor || '—'}</dd></div>
            <div><dt className="text-xs text-muted-foreground">Coordenação pedagógica</dt><dd className="font-medium">{ficha?.coordenador || '—'}</dd></div>
          </dl>
          {contatos.length > 0 && (
            <ul className="mt-4 divide-y border-t">
              {contatos.map((c) => (
                <li key={c.user_id} className="flex items-center gap-2 py-2 text-sm">
                  <span className="min-w-0 flex-1"><span className="font-medium">{c.nome ?? c.email}</span> <span className="text-muted-foreground">· {NOME_PAPEL[c.papel] ?? c.papel}</span></span>
                  {c.telefone && (
                    <a href={whatsapp(c.telefone)} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline" aria-label={`WhatsApp ${fmtTel(c.telefone)}`}>
                      <MessageCircle className="size-3.5" /> {fmtTel(c.telefone)}
                    </a>
                  )}
                </li>
              ))}
            </ul>
          )}
        </Painel>

        <Painel className="lg:col-span-2" titulo="Indicadores da escola" descricao="Último período lançado">
          {ind.data?.indicadores.length ? (
            <ul className="grid grid-cols-1 gap-x-8 sm:grid-cols-2">
              {ind.data.indicadores.map((i) => {
                const r = resumoIndicador(i, ind.data!.lancamentos, id)
                return (
                  <li key={i.id} className="flex items-baseline gap-3 border-b py-2.5">
                    <span className="min-w-0 flex-1 text-sm">{i.titulo}<span className="block text-xs text-muted-foreground">meta {valorInd(Number(i.valor_meta), i.unidade)}{r.periodo ? ` · ${r.periodo}` : ''}</span></span>
                    <span className="text-lg font-bold tabular-nums">{r.valor === undefined ? '—' : valorInd(r.valor, i.unidade)}</span>
                  </li>
                )
              })}
            </ul>
          ) : <p className="text-sm text-muted-foreground">A coordenação ainda não criou os indicadores do 6º ao 9º deste ano.</p>}
        </Painel>

        <Painel className="lg:col-span-2" titulo="Mapa de habilidades" descricao={ultima ? nomeEdicao(ultima) : 'Sem avaliação lançada'}
          acoes={<Seletor aria-label="Componente" value={componente} onChange={(e) => setComponente(e.target.value)} className="h-9 w-48">
            {Object.entries(COMPONENTES_AF).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </Seletor>}>
          {mapa.length ? <div className="grid gap-4"><LegendaFaixas itens={mapa} /><GradeHabilidades itens={mapa} /></div>
            : <p className="text-sm text-muted-foreground">Nenhum resultado deste componente na última avaliação.</p>}
        </Painel>
        <Painel titulo="Evolução da aprendizagem" descricao="Média de acerto por avaliação">
          {linhas.length ? <EvolucaoAf dados={evolucaoAf(linhas)} /> : <p className="text-sm text-muted-foreground">—</p>}
        </Painel>

        <Painel titulo="Projetos em andamento"><Texto valor={ficha?.projetos} /></Painel>
        <Painel titulo="Dificuldades pedagógicas"><Texto valor={ficha?.dificuldades} /></Painel>
        <Painel titulo="Plano de intervenção"><Texto valor={ficha?.intervencao} /></Painel>

        <Painel className="lg:col-span-2" titulo="Tarefas da escola em aberto" acoes={<Link to={claims?.papel === 'diretor' ? '/escola/plano' : '/anos-finais/plano'} className="text-sm font-medium text-primary hover:underline">Plano de ação</Link>}>
          {tarefas.length ? (
            <ul className="divide-y">
              {tarefas.slice(0, 8).map((t) => (
                <li key={t.id} className="flex items-center gap-3 py-2.5 text-sm">
                  <span className="size-2 rounded-full" style={{ background: STATUS[t.status]?.cor }} aria-hidden />
                  <span className="min-w-0 flex-1 truncate">{t.titulo}</span>
                  {t.prazo && <span className="text-xs text-muted-foreground tabular-nums">{new Date(t.prazo + 'T12:00:00').toLocaleDateString('pt-BR')}</span>}
                </li>
              ))}
            </ul>
          ) : <p className="text-sm text-muted-foreground">Nenhuma tarefa em aberto.</p>}
        </Painel>
        <Painel titulo="Histórico do IDEB · 9º ano">
          {historico.length ? (
            <ul className="divide-y">
              {historico.map((h) => <li key={h.edicao} className="flex justify-between py-2 text-sm"><span className="text-muted-foreground">{h.edicao}</span><span className="font-semibold tabular-nums">{fmt(Number(h.valor))}</span></li>)}
            </ul>
          ) : <p className="text-sm text-muted-foreground">Sem IDEB do 9º ano.</p>}
        </Painel>
      </div>

      {editar && <FichaDialog escolaId={id} ficha={ficha} onFechar={() => setEditar(false)} />}
    </>
  )
}

function Texto({ valor }: { valor?: string | null }) {
  return valor ? <p className="text-sm whitespace-pre-line">{valor}</p> : <p className="text-sm text-muted-foreground">Não informado.</p>
}

function FichaDialog({ escolaId, ficha, onFechar }: { escolaId: string; ficha?: Ficha; onFechar: () => void }) {
  const m = useMunicipio().data?.id
  const qc = useQueryClient()
  const [erro, setErro] = useState<string | null>(null)
  const [salvando, setSalvando] = useState(false)

  async function salvar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (salvando) return
    const f = new FormData(e.currentTarget)
    const txt = (k: string) => String(f.get(k) ?? '').trim() || null
    const num = (k: string) => { const v = String(f.get(k) ?? '').trim(); return v ? Number(v) : null }
    setSalvando(true)
    const { error } = await supabase.from('escola_fichas').upsert({
      escola_id: escolaId, municipio_id: m!, segmento: 'anos_finais', diretor: txt('diretor'), coordenador: txt('coordenador'),
      alunos: num('alunos'), turmas: num('turmas'), professores: num('professores'),
      projetos: txt('projetos'), dificuldades: txt('dificuldades'), intervencao: txt('intervencao'), atualizado_em: new Date().toISOString(),
    })
    setSalvando(false)
    if (error) return setErro(mensagemErro(error))
    await qc.invalidateQueries({ queryKey: ['fichas'] })
    onFechar()
  }

  return (
    <Dialog open onOpenChange={(a) => !a && onFechar()}>
      <DialogContent className="max-h-[92svh] overflow-y-auto sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>Ficha da escola · 6º ao 9º</DialogTitle>
          <DialogDescription>Preenchida uma vez, alimenta o painel da rede e esta página.</DialogDescription>
        </DialogHeader>
        <form onSubmit={salvar} className="grid gap-3 sm:grid-cols-6">
          <Campo rotulo="Direção" className="sm:col-span-3"><Input name="diretor" maxLength={160} defaultValue={ficha?.diretor ?? ''} /></Campo>
          <Campo rotulo="Coordenação pedagógica" className="sm:col-span-3"><Input name="coordenador" maxLength={160} defaultValue={ficha?.coordenador ?? ''} /></Campo>
          <Campo rotulo="Alunos" className="sm:col-span-2"><Input name="alunos" type="number" min={0} max={100000} defaultValue={ficha?.alunos ?? ''} /></Campo>
          <Campo rotulo="Turmas" className="sm:col-span-2"><Input name="turmas" type="number" min={0} max={1000} defaultValue={ficha?.turmas ?? ''} /></Campo>
          <Campo rotulo="Professores" className="sm:col-span-2"><Input name="professores" type="number" min={0} max={5000} defaultValue={ficha?.professores ?? ''} /></Campo>
          <Campo rotulo="Projetos em andamento" className="sm:col-span-6"><Textarea name="projetos" rows={3} maxLength={3000} defaultValue={ficha?.projetos ?? ''} /></Campo>
          <Campo rotulo="Dificuldades pedagógicas" className="sm:col-span-6"><Textarea name="dificuldades" rows={3} maxLength={3000} defaultValue={ficha?.dificuldades ?? ''} /></Campo>
          <Campo rotulo="Plano de intervenção" className="sm:col-span-6"><Textarea name="intervencao" rows={3} maxLength={3000} defaultValue={ficha?.intervencao ?? ''} /></Campo>
          <div className="sm:col-span-6"><ErroForm>{erro}</ErroForm></div>
          <DialogFooter className="sm:col-span-6">
            <Button type="button" variant="outline" onClick={onFechar}>Cancelar</Button>
            <Button type="submit" disabled={salvando}>{salvando ? 'Salvando…' : 'Salvar'}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
