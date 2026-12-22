import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Plus } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { faixaKpi, Kpi } from '@/components/carta/acompanhamento'
import { CabecalhoPagina } from '@/components/carta/cabecalho'
import { Campo, ErroForm, Seletor } from '@/components/carta/campo'
import { Vazio } from '@/components/carta/painel'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Skeleton } from '@/components/ui/skeleton'
import { Textarea } from '@/components/ui/textarea'
import { useEscolasAf } from '@/lib/anos-finais'
import { useMunicipio } from '@/lib/dados'
import type { Tables } from '@/lib/database.types'
import { mensagemErro } from '@/lib/erros'
import { podeGerir } from '@/lib/permissoes'
import { useSessao } from '@/lib/sessao'
import { supabase } from '@/lib/supabase'

type Solicitacao = Tables<'solicitacoes'>
const STATUS: Record<string, { nome: string; cor: string }> = {
  aberta: { nome: 'Aguardando resposta', cor: 'var(--h-2)' },
  respondida: { nome: 'Respondida', cor: '#0066cc' },
  concluida: { nome: 'Concluída', cor: '#30a46c' },
}
const data = (iso: string) => new Date(iso).toLocaleDateString('pt-BR', { day: '2-digit', month: 'short' })

// Solicitações: a escola encaminha demandas à SEMED e acompanha a resposta
export default function Solicitacoes() {
  const { claims } = useSessao()
  const m = useMunicipio().data?.id
  const qc = useQueryClient()
  const escolas = useEscolasAf()
  const [status, setStatus] = useState('pendentes')
  const [nova, setNova] = useState(false)
  const [erro, setErro] = useState<string | null>(null)
  const gere = podeGerir(claims, 'anos_finais')
  const diretor = claims?.papel === 'diretor'
  const lista = useQuery({
    queryKey: ['solicitacoes', m], enabled: !!m,
    queryFn: async () => {
      const { data, error } = await supabase.from('solicitacoes').select('*').eq('municipio_id', m!).eq('segmento', 'anos_finais')
        .order('criado_em', { ascending: false }).limit(500)
      if (error) throw error
      return data
    },
  })
  const todas = lista.data ?? []
  const nomeEscola = new Map((escolas.data ?? []).map((e) => [e.id, e.nome]))
  const visiveis = todas.filter((s) => status === 'todas' || (status === 'pendentes' ? s.status !== 'concluida' : s.status === status))

  async function alterar(id: string, campos: Partial<Pick<Solicitacao, 'status' | 'resposta'>>) {
    setErro(null)
    const { error } = await supabase.from('solicitacoes').update(campos).eq('id', id)
    if (error) return setErro(mensagemErro(error))
    await qc.invalidateQueries({ queryKey: ['solicitacoes'] })
  }

  return (
    <>
      <CabecalhoPagina
        titulo="Solicitações"
        descricao={diretor ? 'Encaminhe demandas da escola à SEMED e acompanhe a resposta.' : 'Demandas das escolas para a SEMED, com resposta registrada.'}
        filtros={diretor && <Button className="h-10 px-5" onClick={() => setNova(true)}><Plus /> Nova solicitação</Button>}
      />
      <dl className={faixaKpi}>
        <Kpi rotulo="Aguardando resposta" valor={todas.filter((s) => s.status === 'aberta').length} />
        <Kpi rotulo="Respondidas" valor={todas.filter((s) => s.status === 'respondida').length} nota="esperando a escola concluir" />
        <Kpi rotulo="Concluídas" valor={todas.filter((s) => s.status === 'concluida').length} />
        <Kpi rotulo="Total" valor={todas.length} />
      </dl>
      <Seletor aria-label="Situação" value={status} onChange={(e) => setStatus(e.target.value)} className="mb-4 w-full sm:w-64">
        <option value="pendentes">Em aberto e respondidas</option>
        {Object.entries(STATUS).map(([k, v]) => <option key={k} value={k}>{v.nome}</option>)}
        <option value="todas">Todas</option>
      </Seletor>
      <ErroForm>{erro}</ErroForm>

      {lista.isLoading ? <Skeleton className="h-64" /> : !visiveis.length ? (
        <Vazio titulo="Nenhuma solicitação aqui">{diretor ? 'Quando a escola precisar de algo da SEMED, registre aqui: fica tudo documentado.' : 'As demandas das escolas aparecem aqui.'}</Vazio>
      ) : (
        <ol className="grid gap-4">
          {visiveis.map((s) => (
            <li key={s.id} className="cartao grid gap-2 p-5 sm:p-6">
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                <h2 className="text-[1.0625rem] font-bold tracking-[-0.015em]">{s.titulo}</h2>
                <span className="text-xs font-semibold" style={{ color: STATUS[s.status]?.cor }}>{STATUS[s.status]?.nome}</span>
              </div>
              <p className="text-xs text-muted-foreground">{nomeEscola.get(s.escola_id) ?? 'Escola'} · {data(s.criado_em)}</p>
              <p className="text-sm whitespace-pre-line">{s.texto}</p>
              {s.resposta && (
                <div className="rounded-2xl bg-muted px-4 py-3 text-sm">
                  <p className="mb-1 text-xs font-semibold text-muted-foreground">Resposta da SEMED{s.respondido_em ? ` · ${data(s.respondido_em)}` : ''}</p>
                  <p className="whitespace-pre-line">{s.resposta}</p>
                </div>
              )}
              {gere && s.status !== 'concluida' && <Responder s={s} onSalvar={(resposta) => alterar(s.id, { resposta })} />}
              {diretor && s.status === 'respondida' && (
                <div><Button size="sm" variant="outline" onClick={() => alterar(s.id, { status: 'concluida' })}>Marcar como resolvida</Button></div>
              )}
            </li>
          ))}
        </ol>
      )}
      {nova && <NovaSolicitacao escola={claims?.escolaId} onFechar={() => setNova(false)} />}
    </>
  )
}

function Responder({ s, onSalvar }: { s: Solicitacao; onSalvar: (r: string) => Promise<void> }) {
  const [texto, setTexto] = useState(s.resposta ?? '')
  const [salvando, setSalvando] = useState(false)
  return (
    <form className="grid gap-2" onSubmit={async (e) => { e.preventDefault(); setSalvando(true); await onSalvar(texto.trim()); setSalvando(false) }}>
      <Textarea aria-label="Resposta" rows={2} maxLength={3000} value={texto} onChange={(e) => setTexto(e.target.value)} placeholder="Escreva a resposta para a escola" />
      <div><Button size="sm" type="submit" disabled={salvando || !texto.trim() || texto.trim() === s.resposta}>{s.resposta ? 'Atualizar resposta' : 'Responder'}</Button></div>
    </form>
  )
}

function NovaSolicitacao({ escola, onFechar }: { escola?: string; onFechar: () => void }) {
  const m = useMunicipio().data?.id
  const qc = useQueryClient()
  const [erro, setErro] = useState<string | null>(null)
  const [salvando, setSalvando] = useState(false)
  async function salvar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (salvando || !m || !escola) return
    const f = new FormData(e.currentTarget)
    setSalvando(true)
    const { error } = await supabase.from('solicitacoes').insert({
      municipio_id: m, escola_id: escola, segmento: 'anos_finais', titulo: String(f.get('titulo')).trim(), texto: String(f.get('texto')).trim(),
    })
    setSalvando(false)
    if (error) return setErro(mensagemErro(error))
    await qc.invalidateQueries({ queryKey: ['solicitacoes'] })
    onFechar()
  }
  return (
    <Dialog open onOpenChange={(a) => !a && onFechar()}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Nova solicitação</DialogTitle>
          <DialogDescription>A coordenação do 6º ao 9º recebe e responde por aqui.</DialogDescription>
        </DialogHeader>
        <form onSubmit={salvar} className="grid gap-3">
          <Campo rotulo="Assunto"><Input name="titulo" required minLength={3} maxLength={160} placeholder="Ex.: Falta professor de Matemática no 8º B" /></Campo>
          <Campo rotulo="Detalhes"><Textarea name="texto" required rows={5} maxLength={3000} /></Campo>
          <ErroForm>{erro}</ErroForm>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onFechar}>Cancelar</Button>
            <Button type="submit" disabled={salvando}>{salvando ? 'Enviando…' : 'Enviar'}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
