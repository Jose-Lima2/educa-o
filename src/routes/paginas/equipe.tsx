import { useQuery, useQueryClient } from '@tanstack/react-query'
import { KeyRound, School, Search, UserPlus } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { CabecalhoPagina } from '@/components/carta/cabecalho'
import { Campo, ErroForm, Seletor } from '@/components/carta/campo'
import { ConviteDialog, ListaEquipe } from '@/components/carta/convite'
import { Painel, Vazio } from '@/components/carta/painel'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Skeleton } from '@/components/ui/skeleton'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import type { Tables } from '@/lib/database.types'
import { useContatos } from '@/lib/comunicacao'
import { mensagemErro } from '@/lib/erros'
import { NOME_SEGMENTO } from '@/lib/permissoes'
import { useSessao } from '@/lib/sessao'
import { supabase, type Segmento } from '@/lib/supabase'

type Escola = Tables<'escolas'>

// Gerente: quem acessa o município e quais escolas existem (e que segmentos atendem)
export default function Equipe() {
  const { claims } = useSessao()
  const ehGerente = claims?.papel === 'gerente'
  // Coordenação: cria o acesso da direção das escolas do seu segmento
  const ehCoord = claims?.papel === 'coordenador'
  const podeConvidar = ehGerente || ehCoord
  const [convidar, setConvidar] = useState<{ escolaId?: string } | null>(null)
  const contatos = useContatos()
  const [escolaForm, setEscolaForm] = useState<{ e: Escola | null } | null>(null)
  const [busca, setBusca] = useState('')
  const [papel, setPapel] = useState('')

  const membros = useQuery({
    queryKey: ['membros'],
    enabled: !ehCoord,
    queryFn: async () => {
      const { data, error } = await supabase.from('membros').select('user_id, nome, email, papel, segmento, escola_id, escola:escolas(nome)').neq('papel', 'dono').order('papel').order('nome')
      if (error) throw error
      return data
    },
  })
  const escolas = useQuery({
    queryKey: ['escolas', 'todas'],
    queryFn: async () => {
      const { data, error } = await supabase.from('escolas').select('*').order('nome')
      if (error) throw error
      return data
    },
  })

  // A coordenação não lê a tabela de membros: usa os contatos da rede (só a direção das suas escolas)
  const minhasEscolas = (escolas.data ?? []).filter((e) => !ehCoord || (!!claims?.segmento && e.segmentos.includes(claims.segmento)))
  const nomeEscola = new Map(minhasEscolas.map((e) => [e.id, e.nome]))
  const equipe = ehCoord
    ? (contatos.data ?? []).filter((c) => c.papel === 'diretor' && nomeEscola.has(c.escola_id!)).map((c) => ({ ...c, escola: { nome: nomeEscola.get(c.escola_id!)! } }))
    : membros.data
  const termo = busca.trim().toLocaleLowerCase('pt-BR')
  const pessoas = (equipe ?? []).filter((x) => (!papel || x.papel === papel)
    && (!termo || `${x.nome ?? ''} ${x.email ?? ''} ${x.escola?.nome ?? ''}`.toLocaleLowerCase('pt-BR').includes(termo)))
  const listaEscolas = (minhasEscolas ?? []).filter((e) => !termo || e.nome.toLocaleLowerCase('pt-BR').includes(termo))
  const diretorDe = new Map((equipe ?? []).filter((x) => x.papel === 'diretor').map((x) => [x.escola_id, x]))
  const semDiretor = (minhasEscolas ?? []).filter((e) => !diretorDe.has(e.id)).length
  const conta = (p: string) => (equipe ?? []).filter((x) => x.papel === p).length

  return (
    <>
      <CabecalhoPagina
        titulo={ehCoord ? 'Escolas e acessos' : 'Equipe e escolas'}
        descricao={ehCoord ? 'Crie o acesso da direção das escolas que você coordena e reenvie o link quando precisar.' : 'Convide a coordenação e a direção das escolas. Cada perfil vê só o que é dele.'}
        filtros={podeConvidar && (
          <>
            {ehGerente && <Button variant="outline" onClick={() => setEscolaForm({ e: null })}><School /> Cadastrar escola</Button>}
            <Button onClick={() => setConvidar({})}><UserPlus /> {ehCoord ? 'Convidar diretor(a)' : 'Convidar pessoa'}</Button>
          </>
        )}
      />
      {!ehCoord && <dl className="cartao mb-5 grid grid-cols-2 overflow-hidden lg:grid-cols-4 [&>div]:px-5 [&>div]:py-4 sm:[&>div]:px-6 [&>div:nth-child(odd)]:border-r [&>div:nth-child(-n+2)]:border-b lg:[&>div]:border-b-0 lg:[&>div:not(:last-child)]:border-r">
        <div><dt className="text-[0.6875rem] font-bold tracking-[0.12em] text-muted-foreground uppercase">Gestão</dt><dd className="mt-1.5 text-2xl font-bold tabular-nums">{conta('gerente') + conta('secretario')}</dd></div>
        <div><dt className="text-[0.6875rem] font-bold tracking-[0.12em] text-muted-foreground uppercase">Coordenação</dt><dd className="mt-1.5 text-2xl font-bold tabular-nums">{conta('coordenador')}</dd></div>
        <div><dt className="text-[0.6875rem] font-bold tracking-[0.12em] text-muted-foreground uppercase">Diretores</dt><dd className="mt-1.5 text-2xl font-bold tabular-nums">{conta('diretor')}</dd></div>
        <div><dt className="text-[0.6875rem] font-bold tracking-[0.12em] text-muted-foreground uppercase">Escolas sem diretor</dt><dd className={`mt-1.5 text-2xl font-bold tabular-nums ${semDiretor ? 'text-[var(--h-2)]' : ''}`}>{semDiretor}<span className="text-base text-muted-foreground">/{minhasEscolas?.length ?? 0}</span></dd></div>
      </dl>}
      <Tabs defaultValue="equipe">
        <div className="flex flex-wrap items-center gap-2">
        <TabsList>
          <TabsTrigger value="equipe">Equipe {equipe && <span className="text-muted-foreground tabular-nums">{equipe.length}</span>}</TabsTrigger>
          <TabsTrigger value="escolas">Escolas {minhasEscolas && <span className="text-muted-foreground tabular-nums">{minhasEscolas.length}</span>}</TabsTrigger>
        </TabsList>
        <label className="relative block w-full sm:ml-auto sm:w-64">
          <Search className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="Buscar pessoa ou escola" className="pl-10" aria-label="Buscar pessoa ou escola" />
        </label>
        {!ehCoord && <Seletor aria-label="Filtrar por perfil" value={papel} onChange={(e) => setPapel(e.target.value)} className="w-full sm:w-44">
          <option value="">Todos os perfis</option>
          <option value="gerente">Gerente de ensino</option>
          <option value="secretario">Secretário(a)</option>
          <option value="coordenador">Coordenação</option>
          <option value="diretor">Direção</option>
        </Seletor>}
        </div>
        <TabsContent value="equipe">
          <Painel className="mt-3">
            <div className="pt-4">
              {(membros.isLoading || contatos.isLoading) ? <Skeleton className="h-32" /> : equipe?.length && !pessoas.length ? <p className="text-sm text-muted-foreground">Ninguém encontrado.</p> : equipe?.length ? (
                <ListaEquipe membros={pessoas} podeGerarLink={(p) => (ehGerente && p === 'coordenador') || (podeConvidar && p === 'diretor')} />
              ) : (
                <Vazio titulo="Ninguém convidado ainda">Convide a coordenação do 1º ao 5º e a direção de cada escola.</Vazio>
              )}
            </div>
          </Painel>
        </TabsContent>
        <TabsContent value="escolas">
          <Painel className="mt-3">
            <div className="pt-4">
              {escolas.isLoading ? <Skeleton className="h-32" /> : minhasEscolas?.length ? (
                <ul className="divide-y">
                  {listaEscolas.map((e) => (
                    <li key={e.id} className="flex flex-wrap items-center gap-x-6 gap-y-1 py-3">
                      <div className="min-w-0 flex-1">
                        <p className="font-medium">{e.nome}</p>
                        <p className="text-sm text-muted-foreground tabular-nums">INEP {e.codigo_inep}{diretorDe.get(e.id) ? <> · Direção: <span className="text-foreground">{diretorDe.get(e.id)!.nome ?? diretorDe.get(e.id)!.email}</span></> : <span className="font-semibold text-[var(--h-2)]"> · sem diretor(a)</span>}</p>
                      </div>
                      <div className="flex flex-wrap gap-1">
                        {e.segmentos.length ? e.segmentos.map((s) => (
                          <span key={s} className="rounded-full bg-muted px-2.5 py-1 text-xs font-medium">{NOME_SEGMENTO[s]}</span>
                        )) : <span className="text-xs text-[oklch(0.5_0.12_50)]">Sem segmento: não recebe metas nem agenda</span>}
                      </div>
                      <div className="flex gap-1.5">
                        {podeConvidar && !diretorDe.has(e.id) && <Button size="sm" onClick={() => setConvidar({ escolaId: e.id })}><KeyRound /> Criar acesso</Button>}
                        {ehGerente && <Button variant="outline" size="sm" onClick={() => setEscolaForm({ e })}>Editar</Button>}
                      </div>
                    </li>
                  ))}
                </ul>
              ) : (
                <Vazio titulo="Nenhuma escola cadastrada">Cadastre as escolas da rede e marque quais segmentos cada uma atende.</Vazio>
              )}
            </div>
          </Painel>
        </TabsContent>
      </Tabs>
      {convidar && (
        <ConviteDialog aberto onFechar={() => setConvidar(null)} papeis={ehCoord || convidar.escolaId ? ['diretor'] : ['coordenador', 'diretor']}
          escolas={minhasEscolas} escolaId={convidar.escolaId} />
      )}
      {escolaForm && <EscolaDialog key={escolaForm.e?.id ?? 'nova'} escola={escolaForm.e} onFechar={() => setEscolaForm(null)} />}
    </>
  )
}

function EscolaDialog({ escola, onFechar }: { escola: Escola | null; onFechar: () => void }) {
  const { claims } = useSessao()
  const qc = useQueryClient()
  const [erro, setErro] = useState<string | null>(null)
  const [salvando, setSalvando] = useState(false)

  async function salvar(ev: FormEvent<HTMLFormElement>) {
    ev.preventDefault()
    const f = new FormData(ev.currentTarget)
    const linha = {
      nome: String(f.get('nome')).trim(),
      codigo_inep: String(f.get('codigo_inep')).trim(),
      segmentos: f.getAll('segmentos').map(String) as Segmento[],
    }
    setSalvando(true)
    const { error } = escola
      ? await supabase.from('escolas').update(linha).eq('id', escola.id)
      : await supabase.from('escolas').insert({ ...linha, municipio_id: claims!.municipioId! })
    setSalvando(false)
    if (error) return setErro(mensagemErro(error))
    await qc.invalidateQueries({ queryKey: ['escolas'] })
    onFechar()
  }

  return (
    <Dialog open onOpenChange={(a) => !a && onFechar()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{escola ? 'Editar escola' : 'Cadastrar escola'}</DialogTitle>
          <DialogDescription>Os segmentos definem quais metas e compromissos a escola acompanha.</DialogDescription>
        </DialogHeader>
        <form onSubmit={salvar} className="grid gap-3">
          <Campo rotulo="Nome da escola"><Input name="nome" required minLength={3} defaultValue={escola?.nome} autoFocus /></Campo>
          <Campo rotulo="Código INEP" dica="8 dígitos">
            <Input name="codigo_inep" required pattern="\d{8}" inputMode="numeric" maxLength={8} defaultValue={escola?.codigo_inep} />
          </Campo>
          <fieldset className="grid gap-2">
            <legend className="mb-1.5 text-sm font-medium">Segmentos que atende</legend>
            {Object.entries(NOME_SEGMENTO).map(([k, v]) => (
              <label key={k} className="flex items-center gap-2 text-sm">
                <input type="checkbox" name="segmentos" value={k} defaultChecked={escola ? escola.segmentos.includes(k as Segmento) : k === 'anos_iniciais'} className="size-4 accent-[var(--primary)]" />
                {v}
              </label>
            ))}
          </fieldset>
          <ErroForm>{erro}</ErroForm>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onFechar}>Cancelar</Button>
            <Button type="submit" disabled={salvando}>{salvando ? 'Salvando…' : 'Salvar escola'}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
