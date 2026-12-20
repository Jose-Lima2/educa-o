import { useMutation, useQueryClient } from '@tanstack/react-query'
import { Check, CheckCheck, Megaphone, MessageCircle, PenLine, Plus, Search, Trash2 } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { faixaKpi, Kpi } from '@/components/carta/acompanhamento'
import { CabecalhoPagina } from '@/components/carta/cabecalho'
import { Campo, ErroForm, Seletor } from '@/components/carta/campo'
import { Vazio } from '@/components/carta/painel'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Skeleton } from '@/components/ui/skeleton'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Textarea } from '@/components/ui/textarea'
import { PUBLICO, useComunicados, useContatos, whatsapp, type Comunicado, type Contato } from '@/lib/comunicacao'
import { useMunicipio } from '@/lib/dados'
import { mensagemErro } from '@/lib/erros'
import { NOME_SEGMENTO } from '@/lib/permissoes'
import { useSessao } from '@/lib/sessao'
import { supabase, type Segmento } from '@/lib/supabase'
import { cn } from '@/lib/utils'

const quando = (iso: string) => new Date(iso).toLocaleString('pt-BR', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' })

// Quem deveria receber o comunicado (para contar as leituras)
function destinatarios(c: Comunicado, contatos: Contato[]) {
  return contatos.filter((p) => p.user_id !== c.criado_por
    && (c.publico === 'todos' || (c.publico === 'diretores' ? p.papel === 'diretor' : p.papel === 'coordenador'))
    && (!c.segmento || p.papel === 'diretor' || p.papel === 'gerente' || p.papel === 'secretario' || p.segmento === c.segmento))
}

// Mural de comunicados da rede, com confirmação de leitura
export default function Comunicados() {
  const { claims, sessao } = useSessao()
  const eu = sessao?.user.id
  const lista = useComunicados()
  const contatos = useContatos().data ?? []
  const qc = useQueryClient()
  const [form, setForm] = useState<Comunicado | 'novo' | null>(null)
  const [agora] = useState(() => Date.now())
  const [aberto, setAberto] = useState<string | null>(null)
  const [filtro, setFiltro] = useState<'todos' | 'nao_lidos' | 'importantes'>('todos')
  const [busca, setBusca] = useState('')
  const podePublicar = claims?.papel === 'gerente' || claims?.papel === 'coordenador' || claims?.papel === 'dono'
  const nome = new Map(contatos.map((c) => [c.user_id, c.nome ?? c.email ?? 'Alguém']))

  const ler = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from('comunicado_leituras').insert({ comunicado_id: id })
      if (error) throw error
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['comunicados'] }),
  })
  const remover = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from('comunicados').delete().eq('id', id)
      if (error) throw error
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['comunicados'] }),
  })

  const pendente = (c: Comunicado) => c.criado_por !== eu && !c.leituras.some((l) => l.user_id === eu)
  const naoLidos = (lista.data ?? []).filter(pendente).length
  const termo = busca.trim().toLocaleLowerCase('pt-BR')
  // Resumo de quem publica: alcance dos próprios comunicados
  const meus = (lista.data ?? []).filter((c) => c.criado_por === eu || claims?.papel === 'gerente' || claims?.papel === 'dono')
  const alcance = meus.map((c) => { const d = destinatarios(c, contatos); const lidos = new Set(c.leituras.map((l) => l.user_id)); return { total: d.length, leram: d.filter((p) => lidos.has(p.user_id)).length } })
  const somaTotal = alcance.reduce((a, x) => a + x.total, 0)
  const somaLidos = alcance.reduce((a, x) => a + x.leram, 0)
  const recentes = (lista.data ?? []).filter((c) => agora - new Date(c.criado_em).getTime() < 30 * 864e5).length
  const visiveis = (lista.data ?? []).filter((c) =>
    (filtro === 'todos' || (filtro === 'nao_lidos' ? pendente(c) : c.importante))
    && (!termo || `${c.titulo} ${c.texto}`.toLocaleLowerCase('pt-BR').includes(termo)))

  return (
    <>
      <CabecalhoPagina
        titulo="Comunicados"
        descricao={naoLidos ? `${naoLidos} ${naoLidos > 1 ? 'comunicados esperam' : 'comunicado espera'} sua confirmação de leitura.` : 'Avisos da rede para escolas e coordenação, com confirmação de leitura.'}
        filtros={podePublicar && <Button className="h-10 px-5" onClick={() => setForm('novo')}><Plus /> Novo comunicado</Button>}
      />
      {podePublicar && (lista.data?.length ?? 0) > 0 && (
        <dl className={faixaKpi}>
          <Kpi rotulo="Últimos 30 dias" valor={recentes} nota={`${lista.data!.length} comunicados no total`} />
          <Kpi rotulo="Taxa de leitura" valor={somaTotal ? `${Math.round((somaLidos / somaTotal) * 100)}%` : '—'} nota="confirmações sobre destinatários" />
          <Kpi rotulo="Leituras pendentes" valor={<span className={somaTotal - somaLidos ? 'text-[var(--h-2)]' : ''}>{somaTotal - somaLidos}</span>} nota="pessoas que ainda não confirmaram" />
          <Kpi rotulo="Importantes" valor={(lista.data ?? []).filter((c) => c.importante).length} nota="marcados como importantes" />
        </dl>
      )}
      {lista.isLoading ? <Skeleton className="h-64 rounded-[24px]" /> : !lista.data?.length ? (
        <Vazio titulo="Nenhum comunicado ainda">{podePublicar ? 'Publique o primeiro aviso para as escolas e a coordenação.' : 'Os avisos da gestão aparecem aqui.'}</Vazio>
      ) : (
        <>
        <div className="mb-4 flex flex-wrap items-center gap-2">
          <label className="relative block w-full sm:w-64">
            <Search className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="Buscar nos comunicados" className="pl-10" aria-label="Buscar nos comunicados" />
          </label>
          <Tabs value={filtro} onValueChange={(v) => setFiltro(v as typeof filtro)} className="min-w-0 max-w-full">
            <TabsList>
              <TabsTrigger value="todos">Todos</TabsTrigger>
              <TabsTrigger value="nao_lidos">Não lidos{naoLidos > 0 && <span className="ml-1 rounded-full bg-[var(--h-2)] px-1.5 text-[0.6875rem] text-white tabular-nums">{naoLidos}</span>}</TabsTrigger>
              <TabsTrigger value="importantes">Importantes</TabsTrigger>
            </TabsList>
          </Tabs>
        </div>
        {!visiveis.length && <Vazio titulo="Nada por aqui">{filtro === 'nao_lidos' ? 'Você já confirmou a leitura de tudo.' : 'Ajuste a busca ou o filtro.'}</Vazio>}
        <ol className="grid gap-4">
          {visiveis.map((c) => {
            const meu = c.criado_por === eu
            const lido = c.leituras.some((l) => l.user_id === eu)
            const dest = destinatarios(c, contatos)
            const leram = new Set(c.leituras.map((l) => l.user_id))
            const verLeituras = (meu || claims?.papel === 'gerente' || claims?.papel === 'dono') && dest.length > 0
            const qtdLidos = dest.filter((p) => leram.has(p.user_id)).length
            const lidoEm = new Map(c.leituras.map((l) => [l.user_id, l.lido_em]))
            return (
              <li key={c.id} className={cn('cartao p-5 sm:p-6', !meu && !lido && 'ring-2 ring-primary/25')}>
                <div className="flex items-start gap-3">
                  <span className={cn('grid size-10 shrink-0 place-items-center rounded-full', c.importante ? 'bg-[color-mix(in_srgb,var(--h-2)_16%,white)] text-[color-mix(in_srgb,var(--h-2),black_25%)]' : 'bg-[#e8f2fd] text-primary')}><Megaphone className="size-4.5" /></span>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                      <h2 className="text-[1.0625rem] font-bold tracking-[-0.015em]">{c.titulo}</h2>
                      {c.importante && <span className="rounded-full bg-[color-mix(in_srgb,var(--h-2)_16%,white)] px-2.5 py-0.5 text-xs font-semibold text-[color-mix(in_srgb,var(--h-2),black_25%)]">Importante</span>}
                    </div>
                    <p className="mt-0.5 text-xs text-muted-foreground">
                      {nome.get(c.criado_por ?? '') ?? 'Gestão'} · {quando(c.criado_em)} · para {PUBLICO[c.publico]?.toLowerCase()}{c.segmento ? ` (${NOME_SEGMENTO[c.segmento as Segmento]})` : ''}
                    </p>
                    <p className="mt-3 text-sm leading-relaxed whitespace-pre-line">{c.texto}</p>
                    <div className="mt-4 flex flex-wrap items-center gap-2">
                      {!meu && (lido
                        ? <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#248a57]"><CheckCheck className="size-4" /> Leitura confirmada</span>
                        : <Button size="sm" disabled={ler.isPending} onClick={() => ler.mutate(c.id)}><Check /> Confirmar leitura</Button>)}
                      <Button asChild size="sm" variant="outline">
                        <a href={`https://wa.me/?text=${encodeURIComponent(`*${c.titulo}*\n\n${c.texto}`)}`} target="_blank" rel="noopener noreferrer"><MessageCircle /> Enviar no WhatsApp</a>
                      </Button>
                      {verLeituras && (
                        <button type="button" onClick={() => setAberto(aberto === c.id ? null : c.id)} className="ml-auto flex items-center gap-2 text-sm font-semibold text-primary" aria-expanded={aberto === c.id}>
                          <span className="hidden h-1.5 w-16 overflow-hidden rounded-full bg-muted sm:block" aria-hidden><span className="block h-full rounded-full bg-[#30a46c]" style={{ width: `${(qtdLidos / dest.length) * 100}%` }} /></span>
                          Lido por {qtdLidos} de {dest.length}
                        </button>
                      )}
                      {podePublicar && meu && (
                        <Button size="sm" variant="ghost" aria-label="Editar comunicado" onClick={() => setForm(c)}><PenLine /></Button>
                      )}
                      {podePublicar && meu && (
                        <Button size="sm" variant="ghost" className="text-[var(--h-2)]" aria-label="Apagar comunicado" onClick={() => { if (window.confirm('Apagar este comunicado?')) remover.mutate(c.id) }}><Trash2 /></Button>
                      )}
                    </div>
                    {aberto === c.id && (
                      <ul className="mt-3 grid gap-x-4 gap-y-1 rounded-2xl bg-muted p-3 text-sm sm:grid-cols-2">
                        {[...dest].sort((a, b) => Number(leram.has(a.user_id)) - Number(leram.has(b.user_id))).map((p) => (
                          <li key={p.user_id} className="flex min-h-8 items-center gap-2">
                            <span className={cn('size-2 shrink-0 rounded-full', leram.has(p.user_id) ? 'bg-[#30a46c]' : 'bg-[#c7c7cc]')} />
                            <span className="min-w-0 truncate">{p.nome ?? p.email ?? 'Sem nome'}</span>
                            <span className="ml-auto shrink-0 text-xs text-muted-foreground">
                              {leram.has(p.user_id) ? `leu ${quando(lidoEm.get(p.user_id)!)}` : p.telefone ? (
                                <a className="inline-flex items-center gap-1 font-semibold text-primary" target="_blank" rel="noreferrer"
                                  href={whatsapp(p.telefone, `Olá${p.nome ? `, ${p.nome.split(' ')[0]}` : ''}! Tem um comunicado esperando sua leitura no painel: "${c.titulo}".`)}>
                                  <MessageCircle className="size-3.5" /> Lembrar
                                </a>
                              ) : 'pendente'}
                            </span>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                </div>
              </li>
            )
          })}
        </ol>
        </>
      )}
      {form && <NovoComunicado item={form === 'novo' ? null : form} onFechar={() => setForm(null)} />}
    </>
  )
}

// Modelos para começar mais rápido os avisos que se repetem
const MODELOS = [
  { nome: 'Reunião', titulo: 'Reunião de diretores', texto: 'Convidamos a direção para reunião no dia __/__, às __h, em ________.\n\nPauta:\n- \n\nContamos com a presença de todos.' },
  { nome: 'Prazo de lançamento', titulo: 'Prazo para lançar os resultados', texto: 'Lembramos que o prazo para lançar no sistema os resultados de ________ termina em __/__.\n\nEm caso de dúvida, procure a coordenação.' },
  { nome: 'Sondagem', titulo: 'Aplicação da sondagem', texto: 'A sondagem de escrita e leitura do 1º e 2º ano deve ser aplicada entre __/__ e __/__.\n\nOs resultados devem ser lançados até __/__.' },
  { nome: 'Formação', titulo: 'Formação de professores', texto: 'Formação sobre ________ no dia __/__, às __h, em ________.\n\nPúblico: professores do __ ano.' },
]

function NovoComunicado({ item, onFechar }: { item: Comunicado | null; onFechar: () => void }) {
  const [modelo, setModelo] = useState<(typeof MODELOS)[number] | null>(null)
  const { claims } = useSessao()
  const m = useMunicipio().data?.id
  const qc = useQueryClient()
  const [erro, setErro] = useState<string | null>(null)
  const [salvando, setSalvando] = useState(false)
  const coordenador = claims?.papel === 'coordenador'

  async function salvar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const f = new FormData(e.currentTarget)
    setSalvando(true)
    const seg = coordenador ? claims!.segmento! : (String(f.get('segmento')) || null) as Segmento | null
    const linha = { titulo: String(f.get('titulo')).trim(), texto: String(f.get('texto')).trim(), publico: String(f.get('publico')), segmento: seg, importante: f.get('importante') === 'on' }
    const { error } = item
      ? await supabase.from('comunicados').update(linha).eq('id', item.id)
      : await supabase.from('comunicados').insert({ ...linha, municipio_id: m! })
    setSalvando(false)
    if (error) return setErro(mensagemErro(error))
    await qc.invalidateQueries({ queryKey: ['comunicados'] })
    onFechar()
  }

  return (
    <Dialog open onOpenChange={(a) => !a && onFechar()}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{item ? 'Editar comunicado' : 'Novo comunicado'}</DialogTitle>
          <DialogDescription>{item ? 'As confirmações de leitura já feitas continuam valendo.' : 'Aparece no painel de quem recebe, que confirma a leitura com um toque.'}</DialogDescription>
        </DialogHeader>
        {!item && (
          <div className="-mt-1 flex flex-wrap items-center gap-1.5 text-xs">
            <span className="text-muted-foreground">Começar de um modelo:</span>
            {MODELOS.map((x) => (
              <button key={x.nome} type="button" onClick={() => setModelo(x)} aria-pressed={modelo === x}
                className={cn('rounded-full px-2.5 py-1 font-medium transition-colors', modelo === x ? 'bg-primary text-primary-foreground' : 'bg-muted hover:bg-accent')}>{x.nome}</button>
            ))}
          </div>
        )}
        <form key={modelo?.nome ?? 'vazio'} onSubmit={salvar} className="grid gap-3 sm:grid-cols-2">
          <Campo rotulo="Título" className="sm:col-span-2"><Input name="titulo" required minLength={3} maxLength={140} autoFocus defaultValue={item?.titulo ?? modelo?.titulo} placeholder="Ex.: Reunião de diretores na sexta" /></Campo>
          <Campo rotulo="Para quem">
            <Seletor name="publico" defaultValue={item?.publico ?? 'todos'}>
              {Object.entries(PUBLICO).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </Seletor>
          </Campo>
          {coordenador ? <Campo rotulo="Segmento"><Input value={NOME_SEGMENTO[claims!.segmento!]} disabled /></Campo> : (
            <Campo rotulo="Segmento">
              <Seletor name="segmento" defaultValue={item?.segmento ?? ''}>
                <option value="">Toda a rede</option>
                {Object.entries(NOME_SEGMENTO).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
              </Seletor>
            </Campo>
          )}
          <Campo rotulo="Mensagem" className="sm:col-span-2"><Textarea name="texto" required rows={6} maxLength={5000} defaultValue={item?.texto ?? modelo?.texto} /></Campo>
          <label className="flex items-center gap-2 text-sm font-medium sm:col-span-2"><input type="checkbox" name="importante" defaultChecked={item?.importante} className="size-4 accent-[var(--h-2)]" /> Marcar como importante</label>
          <div className="sm:col-span-2"><ErroForm>{erro}</ErroForm></div>
          <DialogFooter className="sm:col-span-2">
            <Button type="button" variant="outline" onClick={onFechar}>Cancelar</Button>
            <Button type="submit" disabled={salvando || !m}>{salvando ? 'Salvando…' : item ? 'Salvar' : 'Publicar'}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
