import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Building2, FileText, LayoutDashboard, Search, UserPlus } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router'
import { CabecalhoPagina } from '@/components/carta/cabecalho'
import { Campo, ErroForm, Seletor } from '@/components/carta/campo'
import { ConviteDialog, ListaEquipe } from '@/components/carta/convite'
import { fmtInt } from '@/components/carta/escala'
import { Painel, Vazio } from '@/components/carta/painel'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Skeleton } from '@/components/ui/skeleton'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Textarea } from '@/components/ui/textarea'
import { escolherMunicipio } from '@/lib/dados'
import { SITUACAO, useClientes, type Cliente, type Situacao } from '@/lib/dono'
import { mensagemErro } from '@/lib/erros'
import { supabase } from '@/lib/supabase'
import { cn } from '@/lib/utils'

const moeda = (v: number) => v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 })
const DIA = 864e5
const normalizar = (s: string) => s.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase()
const data = (iso: string | null | undefined) => (iso ? new Date(iso.length === 10 ? iso + 'T12:00:00' : iso).toLocaleDateString('pt-BR') : '—')

// Dono: municípios clientes, contrato, uso da plataforma e acesso da gestão
export default function Municipios() {
  const navigate = useNavigate()
  const [novo, setNovo] = useState(false)
  const [contrato, setContrato] = useState<Cliente | null>(null)
  const [convite, setConvite] = useState<{ id: string; nome: string } | null>(null)
  const [busca, setBusca] = useState('')
  const [filtro, setFiltro] = useState<'todos' | Situacao>('todos')
  const clientes = useClientes()
  const todos = clientes.data ?? []
  const lista = todos.filter((c) => (filtro === 'todos' || c.situacao === filtro) && normalizar(c.nome).includes(normalizar(busca)))
  const receita = todos.filter((c) => c.situacao === 'ativo').reduce((a, c) => a + Number(c.contrato?.valor_mensal ?? 0), 0)
  const [hoje] = useState(() => Date.now())
  const vencendo = todos.filter((c) => c.situacao !== 'encerrado' && c.contrato?.fim && new Date(c.contrato.fim + 'T12:00:00').getTime() - hoje < 90 * DIA).length
  const gestao = useQuery({
    queryKey: ['membros', 'gestao'],
    queryFn: async () => {
      const { data, error } = await supabase.from('membros').select('user_id, nome, email, papel, segmento, municipio:municipios(nome)').in('papel', ['gerente', 'secretario']).order('nome')
      if (error) throw error
      return data
    },
  })

  return (
    <>
      <CabecalhoPagina
        titulo="Municípios e contratos"
        descricao="Contrato, uso da plataforma e acesso da gestão de cada rede. Municípios do Pará também podem ser cadastrados pelo mapa, já com os dados importados."
        filtros={<Button variant="outline" onClick={() => setNovo(true)}><Building2 /> Cadastrar manualmente</Button>}
      />
      <dl className="cartao mb-5 grid grid-cols-2 overflow-hidden lg:grid-cols-4 [&>div]:px-5 [&>div]:py-4 sm:[&>div]:px-6 [&>div:nth-child(odd)]:border-r [&>div:nth-child(-n+2)]:border-b lg:[&>div]:border-b-0 lg:[&>div:not(:last-child)]:border-r">
        <div><dt className="text-[0.6875rem] font-bold tracking-[0.12em] text-muted-foreground uppercase">Receita mensal</dt><dd className="mt-1.5 text-2xl font-bold tracking-[-0.02em] tabular-nums">{moeda(receita)}</dd><p className="mt-1 text-xs text-muted-foreground">contratos ativos</p></div>
        <div><dt className="text-[0.6875rem] font-bold tracking-[0.12em] text-muted-foreground uppercase">Clientes</dt><dd className="mt-1.5 text-2xl font-bold tabular-nums">{todos.filter((c) => c.situacao !== 'encerrado').length}</dd><p className="mt-1 text-xs text-muted-foreground">{todos.filter((c) => c.situacao === 'ativo').length} ativos · {todos.filter((c) => c.situacao === 'implantacao').length} em implantação</p></div>
        <div><dt className="text-[0.6875rem] font-bold tracking-[0.12em] text-muted-foreground uppercase">Vencem em 90 dias</dt><dd className={cn('mt-1.5 text-2xl font-bold tabular-nums', vencendo > 0 && 'text-[var(--h-2)]')}>{vencendo}</dd><p className="mt-1 text-xs text-muted-foreground">contratos a renovar</p></div>
        <div><dt className="text-[0.6875rem] font-bold tracking-[0.12em] text-muted-foreground uppercase">Uso em 30 dias</dt><dd className="mt-1.5 text-2xl font-bold tabular-nums">{todos.reduce((a, c) => a + c.ativos30, 0)}<span className="text-base text-muted-foreground">/{todos.reduce((a, c) => a + c.pessoas, 0)}</span></dd><p className="mt-1 text-xs text-muted-foreground">pessoas que entraram</p></div>
      </dl>

      <div className="mb-4 flex flex-wrap items-center gap-2">
        <label className="relative block w-full sm:w-64">
          <Search className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="Buscar município" className="pl-10" aria-label="Buscar município" />
        </label>
        <Tabs value={filtro} onValueChange={(v) => setFiltro(v as typeof filtro)} className="min-w-0 max-w-full">
          <TabsList>
            <TabsTrigger value="todos">Todos</TabsTrigger>
            {Object.entries(SITUACAO).map(([k, x]) => <TabsTrigger key={k} value={k}>{x.nome}</TabsTrigger>)}
          </TabsList>
        </Tabs>
      </div>

      <Painel titulo="Redes contratantes" descricao={busca || filtro !== 'todos' ? `${lista.length} de ${todos.length}` : undefined}>
        {clientes.isLoading ? <Skeleton className="h-24" /> : lista.length ? (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b text-left text-xs text-muted-foreground">
                  <th className="py-2 pr-3 font-medium">Município</th>
                  <th className="py-2 pr-3 font-medium">Situação</th>
                  <th className="hidden py-2 pr-3 font-medium lg:table-cell">Vigência</th>
                  <th className="hidden py-2 pr-3 text-right font-medium md:table-cell">Mensalidade</th>
                  <th className="hidden py-2 pr-3 text-right font-medium xl:table-cell">Escolas</th>
                  <th className="hidden py-2 pr-3 font-medium md:table-cell">Uso</th>
                  <th className="py-2 font-medium"><span className="sr-only">Ações</span></th>
                </tr>
              </thead>
              <tbody>
                {lista.map((c) => {
                  const fim = c.contrato?.fim ? new Date(c.contrato.fim + 'T12:00:00').getTime() : null
                  const dias = fim ? Math.round((fim - hoje) / DIA) : null
                  const ini = c.contrato?.inicio ? new Date(c.contrato.inicio + 'T12:00:00').getTime() : null
                  const decorrido = ini && fim && fim > ini ? Math.min(100, Math.max(0, ((hoje - ini) / (fim - ini)) * 100)) : null
                  const uso = c.pessoas ? (c.ativos30 / c.pessoas) * 100 : 0
                  return (
                  <tr key={c.id} className="border-b border-border/60 last:border-0">
                    <td className="py-3 pr-3"><span className="font-medium">{c.nome}</span> <span className="text-muted-foreground">· {c.uf}</span><span className="block text-xs text-muted-foreground">IBGE {c.codigo_ibge}</span></td>
                    <td className="py-3 pr-3"><span className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold" style={{ background: `color-mix(in srgb, ${SITUACAO[c.situacao].cor} 16%, transparent)` }}><span className="size-2 rounded-full" style={{ background: SITUACAO[c.situacao].cor }} />{SITUACAO[c.situacao].nome}</span></td>
                    <td className="hidden py-3 pr-3 text-xs tabular-nums lg:table-cell">
                      {c.contrato?.inicio || c.contrato?.fim ? (
                        <>
                          <span className="text-muted-foreground">{data(c.contrato?.inicio)} a {data(c.contrato?.fim)}</span>
                          {decorrido !== null && <span className="mt-1.5 block h-1 w-36 overflow-hidden rounded-full bg-muted"><span className="block h-full rounded-full bg-primary" style={{ width: `${decorrido}%` }} /></span>}
                          {dias !== null && c.situacao !== 'encerrado' && dias < 90 && <span className={cn('mt-1 block font-semibold', dias < 30 ? 'text-[var(--h-2)]' : 'text-[color-mix(in_srgb,var(--h-3),black_35%)]')}>{dias < 0 ? `venceu há ${-dias} dias` : `vence em ${dias} dias`}</span>}
                        </>
                      ) : <button type="button" onClick={() => setContrato(c)} className="font-semibold text-primary">Registrar vigência</button>}
                    </td>
                    <td className="hidden py-3 pr-3 text-right tabular-nums md:table-cell">{c.contrato?.valor_mensal != null ? moeda(Number(c.contrato.valor_mensal)) : '—'}</td>
                    <td className="hidden py-3 pr-3 text-right tabular-nums xl:table-cell">{fmtInt(c.escolas)}</td>
                    <td className="hidden py-3 pr-3 text-xs md:table-cell">
                      <span className="flex items-center gap-2 tabular-nums"><span className="h-1.5 w-16 overflow-hidden rounded-full bg-muted"><span className="block h-full rounded-full" style={{ width: `${uso}%`, background: uso >= 50 ? '#30a46c' : uso > 0 ? 'var(--h-3)' : 'transparent' }} /></span><b className="font-semibold">{c.ativos30}</b> de {c.pessoas} ativos</span>
                      <span className="block text-muted-foreground">{c.aguardando ? `${c.aguardando} aguardando · ` : ''}último acesso {data(c.ultimoAcesso)}</span>
                    </td>
                    <td className="py-3 text-right"><div className="flex flex-wrap justify-end gap-1">
                      <Button variant="ghost" size="sm" onClick={() => setContrato(c)} aria-label={`Contrato de ${c.nome}`}><FileText /><span className="hidden 2xl:inline">Contrato</span></Button>
                      <Button variant="ghost" size="sm" onClick={() => setConvite({ id: c.id, nome: c.nome })} aria-label={`Convidar gestão de ${c.nome}`}><UserPlus /><span className="hidden 2xl:inline">Convidar</span></Button>
                      <Button variant="outline" size="sm" onClick={() => { escolherMunicipio(c.id); navigate('/rede') }}><LayoutDashboard /> Abrir painel</Button>
                    </div></td>
                  </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        ) : (
          todos.length ? <Vazio titulo="Nenhum município encontrado">Ajuste a busca ou o filtro.</Vazio>
            : <Vazio titulo="Nenhum município ainda">Abra o mapa do Pará para importar o primeiro cliente, ou cadastre manualmente.</Vazio>
        )}
      </Painel>
      <Painel className="mt-5" titulo="Gestão dos municípios" descricao="Gerentes de ensino e secretários(as). Gere um novo link se o anterior expirou.">
        {gestao.isLoading ? <Skeleton className="h-20" /> : gestao.data?.length ? (
          <ListaEquipe membros={gestao.data} podeGerarLink={() => true} mostrarMunicipio />
        ) : (
          <p className="text-sm text-muted-foreground">Ninguém convidado ainda.</p>
        )}
      </Painel>
      {novo && <MunicipioDialog onFechar={() => setNovo(false)} />}
      {contrato && <ContratoDialog cliente={contrato} onFechar={() => setContrato(null)} />}
      {convite && <ConviteDialog aberto onFechar={() => setConvite(null)} papeis={['gerente', 'secretario']} municipio={convite} />}
    </>
  )
}

function ContratoDialog({ cliente, onFechar }: { cliente: Cliente; onFechar: () => void }) {
  const qc = useQueryClient()
  const [erro, setErro] = useState<string | null>(null)
  const [salvando, setSalvando] = useState(false)
  const c = cliente.contrato
  const texto = (f: FormData, k: string) => String(f.get(k) ?? '').trim() || null

  async function salvar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const f = new FormData(e.currentTarget)
    const valor = texto(f, 'valor_mensal')
    setSalvando(true)
    const { error } = await supabase.from('contratos').upsert({
      municipio_id: cliente.id,
      situacao: String(f.get('situacao')) as Situacao,
      inicio: texto(f, 'inicio'), fim: texto(f, 'fim'),
      valor_mensal: valor ? Number(valor.replace(/\./g, '').replace(',', '.')) : null,
      responsavel: texto(f, 'responsavel'), contato: texto(f, 'contato'), observacoes: texto(f, 'observacoes'),
      atualizado_em: new Date().toISOString(),
    })
    setSalvando(false)
    if (error) return setErro(mensagemErro(error))
    await qc.invalidateQueries({ queryKey: ['dono-clientes'] })
    onFechar()
  }

  return (
    <Dialog open onOpenChange={(a) => !a && onFechar()}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Contrato · {cliente.nome}</DialogTitle>
          <DialogDescription>Só você vê estes dados. A gestão do município não tem acesso.</DialogDescription>
        </DialogHeader>
        <form onSubmit={salvar} className="grid gap-3 sm:grid-cols-2">
          <Campo rotulo="Situação">
            <Seletor name="situacao" defaultValue={cliente.situacao}>
              {Object.entries(SITUACAO).map(([k, s]) => <option key={k} value={k}>{s.nome}</option>)}
            </Seletor>
          </Campo>
          <Campo rotulo="Mensalidade (R$)"><Input name="valor_mensal" inputMode="decimal" pattern="[\d.,]*" defaultValue={c?.valor_mensal != null ? String(c.valor_mensal).replace('.', ',') : ''} /></Campo>
          <Campo rotulo="Início"><Input name="inicio" type="date" defaultValue={c?.inicio ?? ''} /></Campo>
          <Campo rotulo="Fim"><Input name="fim" type="date" defaultValue={c?.fim ?? ''} /></Campo>
          <Campo rotulo="Responsável na prefeitura"><Input name="responsavel" defaultValue={c?.responsavel ?? ''} /></Campo>
          <Campo rotulo="Contato"><Input name="contato" defaultValue={c?.contato ?? ''} placeholder="Telefone ou e-mail" /></Campo>
          <Campo rotulo="Observações" className="sm:col-span-2"><Textarea name="observacoes" rows={3} defaultValue={c?.observacoes ?? ''} /></Campo>
          <div className="sm:col-span-2"><ErroForm>{erro}</ErroForm></div>
          <DialogFooter className="sm:col-span-2">
            <Button type="button" variant="outline" onClick={onFechar}>Cancelar</Button>
            <Button type="submit" disabled={salvando}>{salvando ? 'Salvando…' : 'Salvar contrato'}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}

function MunicipioDialog({ onFechar }: { onFechar: () => void }) {
  const qc = useQueryClient()
  const [erro, setErro] = useState<string | null>(null)
  const [salvando, setSalvando] = useState(false)

  async function salvar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const f = new FormData(e.currentTarget)
    setSalvando(true)
    const { error } = await supabase.from('municipios').insert({
      nome: String(f.get('nome')).trim(),
      uf: String(f.get('uf')).trim().toUpperCase(),
      codigo_ibge: String(f.get('codigo_ibge')).trim(),
    })
    setSalvando(false)
    if (error) return setErro(mensagemErro(error))
    await qc.invalidateQueries()
    onFechar()
  }

  return (
    <Dialog open onOpenChange={(a) => !a && onFechar()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Novo município</DialogTitle>
          <DialogDescription>Cada município é isolado: ninguém de outra rede vê os dados dele.</DialogDescription>
        </DialogHeader>
        <form onSubmit={salvar} className="grid gap-3 sm:grid-cols-4">
          <Campo rotulo="Nome" className="sm:col-span-3"><Input name="nome" required minLength={2} autoFocus /></Campo>
          <Campo rotulo="UF"><Input name="uf" required pattern="[A-Za-z]{2}" maxLength={2} className="uppercase" /></Campo>
          <Campo rotulo="Código IBGE" dica="7 dígitos" className="sm:col-span-4">
            <Input name="codigo_ibge" required pattern="\d{7}" inputMode="numeric" maxLength={7} />
          </Campo>
          <div className="sm:col-span-4"><ErroForm>{erro}</ErroForm></div>
          <DialogFooter className="sm:col-span-4">
            <Button type="button" variant="outline" onClick={onFechar}>Cancelar</Button>
            <Button type="submit" disabled={salvando}>{salvando ? 'Salvando…' : 'Cadastrar município'}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
