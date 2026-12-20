import { Check, Contact, Copy, Download, Mail, MessageCircle, Phone, School, Search, UserPlus } from 'lucide-react'
import { Link } from 'react-router'
import { useState } from 'react'
import { faixaKpi, Kpi } from '@/components/carta/acompanhamento'
import { CabecalhoPagina } from '@/components/carta/cabecalho'
import { Seletor } from '@/components/carta/campo'
import { Painel, Vazio } from '@/components/carta/painel'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Skeleton } from '@/components/ui/skeleton'
import { fmtTel, NOME_PAPEL, useContatos, whatsapp, type Contato } from '@/lib/comunicacao'
import { useEscolas } from '@/lib/dados'
import { NOME_SEGMENTO } from '@/lib/permissoes'
import { cn } from '@/lib/utils'

const normalizar = (s: string) => s.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase()

// Uma pessoa com os atalhos de contato (WhatsApp, ligar, e-mail)
function Pessoa({ c }: { c: Contato }) {
  const iniciais = (c.nome ?? c.email ?? '?').split(/\s+/).map((p) => p[0]).slice(0, 2).join('').toUpperCase()
  return (
    <div className="flex items-center gap-3 py-2.5">
      <span className="grid size-9 shrink-0 place-items-center rounded-full bg-[#e8f2fd] text-xs font-bold text-primary">{iniciais}</span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-sm font-semibold">{c.nome ?? c.email ?? 'Sem nome'}</span>
        <span className="block truncate text-xs text-muted-foreground">
          {NOME_PAPEL[c.papel] ?? c.papel}{c.segmento ? ` · ${NOME_SEGMENTO[c.segmento]}` : ''}{c.telefone ? ` · ${fmtTel(c.telefone)}` : ''}
        </span>
      </span>
      <span className="flex shrink-0 gap-1">
        {c.telefone && <>
          <a href={whatsapp(c.telefone)} target="_blank" rel="noopener noreferrer" aria-label={`WhatsApp de ${c.nome ?? ''}`} className="grid size-9 place-items-center rounded-full bg-[#e3f5ea] text-[#248a57] transition-colors hover:bg-[#cdeedb]"><MessageCircle className="size-4" /></a>
          <a href={`tel:+55${c.telefone}`} aria-label={`Ligar para ${c.nome ?? ''}`} className="hidden size-9 place-items-center rounded-full bg-muted text-foreground transition-colors hover:bg-accent sm:grid"><Phone className="size-4" /></a>
        </>}
        {c.email && <a href={`mailto:${c.email}`} aria-label={`E-mail para ${c.nome ?? ''}`} className="grid size-9 place-items-center rounded-full bg-muted text-foreground transition-colors hover:bg-accent"><Mail className="size-4" /></a>}
      </span>
    </div>
  )
}

// Agenda de contatos da rede: gestão, coordenação e a direção de cada escola
export default function Contatos() {
  const contatos = useContatos()
  const escolas = useEscolas()
  const [busca, setBusca] = useState('')
  const [semTel, setSemTel] = useState(false)
  const [perfil, setPerfil] = useState('')
  const [copiado, setCopiado] = useState(false)
  const termo = normalizar(busca.trim())
  const todos = contatos.data ?? []
  const casa = (texto: string | null | undefined) => !termo || normalizar(texto ?? '').includes(termo)
  // Perfil: gestão (gerente/secretaria), coordenação ou direção
  const dePerfil = (c: Contato) => !perfil || (perfil === 'gestao' ? c.papel === 'gerente' || c.papel === 'secretario' : c.papel === perfil)
  const filtrados = todos.filter((c) => (!semTel || !c.telefone) && dePerfil(c))
  const comTel = filtrados.filter((c) => c.telefone && casa(c.nome ?? c.email))
  const diretores = new Set(todos.filter((c) => c.papel === 'diretor').map((c) => c.escola_id))
  const totalEscolas = escolas.data?.length ?? 0
  async function copiarNumeros() {
    await navigator.clipboard.writeText(comTel.map((c) => `+55 ${fmtTel(c.telefone!)}`).join('\n'))
    setCopiado(true)
    setTimeout(() => setCopiado(false), 2000)
  }
  const gestao = filtrados.filter((c) => c.papel !== 'diretor' && casa(c.nome ?? c.email))
  const porEscola = perfil && perfil !== 'diretor' ? [] : (escolas.data ?? [])
    .map((e) => ({ escola: e, pessoas: filtrados.filter((c) => c.escola_id === e.id) }))
    .filter(({ escola, pessoas }) => (!semTel || pessoas.length > 0) && (casa(escola.nome) || pessoas.some((p) => casa(p.nome))))
  const nomeEscola = new Map((escolas.data ?? []).map((e) => [e.id, e.nome]))
  const semTelefone = todos.filter((c) => !c.telefone).length

  return (
    <>
      <CabecalhoPagina
        titulo="Contatos da rede"
        descricao="Gestão, coordenação e a direção de cada escola, com WhatsApp, telefone e e-mail num toque."
        filtros={<>
          <label className="relative block w-full sm:w-64">
            <Search className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="Buscar pessoa ou escola" className="pl-10" aria-label="Buscar pessoa ou escola" />
          </label>
          <Tabs value={semTel ? 'sem' : 'todos'} onValueChange={(v) => setSemTel(v === 'sem')} className="min-w-0 max-w-full">
            <TabsList><TabsTrigger value="todos">Todos</TabsTrigger><TabsTrigger value="sem">Sem telefone</TabsTrigger></TabsList>
          </Tabs>
          {todos.length > 0 && <Button variant="outline" className="h-10" onClick={() => exportar(todos, nomeEscola)}><Download /> Planilha</Button>}
        </>}
      />
      {todos.length > 0 && (
        <dl className={faixaKpi}>
          <Kpi rotulo="Pessoas" valor={todos.length} nota="com acesso ao painel" />
          <Kpi rotulo="Com WhatsApp" valor={todos.length - semTelefone} nota={`${Math.round(((todos.length - semTelefone) / todos.length) * 100)}% com telefone`} />
          <Kpi rotulo="Escolas com direção" valor={<>{diretores.size}<span className="text-base text-muted-foreground">/{totalEscolas}</span></>} nota="diretor(a) com acesso" />
          <Kpi rotulo="Coordenação" valor={todos.filter((c) => c.papel === 'coordenador').length} nota="coordenadores convidados" />
        </dl>
      )}
      {todos.length > 0 && (
        <div className="mb-5 flex flex-wrap items-center gap-2">
          <Seletor aria-label="Filtrar por perfil" value={perfil} onChange={(e) => setPerfil(e.target.value)} className="w-full sm:w-52">
            <option value="">Todos os perfis</option>
            <option value="gestao">Gestão da rede</option>
            <option value="coordenador">Coordenação</option>
            <option value="diretor">Direção das escolas</option>
          </Seletor>
          {comTel.length > 0 && <>
            <Button variant="outline" className="h-10" onClick={copiarNumeros}>{copiado ? <><Check /> Copiados</> : <><Copy /> Copiar {comTel.length} {comTel.length === 1 ? 'número' : 'números'}</>}</Button>
            <Button variant="outline" className="h-10" onClick={() => salvarVcf(comTel, nomeEscola)}><Contact /> Salvar no celular</Button>
          </>}
          <p className="w-full text-xs text-muted-foreground sm:w-auto sm:flex-1">Copie os números para montar um grupo no WhatsApp ou salve todos de uma vez na agenda do celular.</p>
        </div>
      )}
      {semTelefone > 0 && (
        <p className="mb-5 rounded-2xl bg-muted px-4 py-3 text-sm text-muted-foreground">
          {semTelefone} {semTelefone > 1 ? 'pessoas ainda não cadastraram' : 'pessoa ainda não cadastrou'} o telefone. Cada um adiciona o seu em <b className="font-semibold text-foreground">Configurações</b>.
        </p>
      )}
      {contatos.isLoading || escolas.isLoading ? <Skeleton className="h-96 rounded-[24px]" /> : (
        <div className={cn('grid grid-cols-1 items-start gap-5', !perfil && 'xl:grid-cols-[minmax(0,1fr)_minmax(0,1.5fr)]')}>
          {perfil !== 'diretor' && <Painel titulo="Gestão e coordenação" descricao={`${gestao.length} ${gestao.length === 1 ? 'pessoa' : 'pessoas'}`}>
            {gestao.length ? <div className="divide-y">{gestao.map((c) => <Pessoa key={c.user_id} c={c} />)}</div>
              : <p className="text-sm text-muted-foreground">Ninguém encontrado.</p>}
          </Painel>}
          {(!perfil || perfil === 'diretor') && <Painel titulo="Escolas" descricao={`${porEscola.length} ${porEscola.length === 1 ? 'escola' : 'escolas'}`}>
            {porEscola.length ? (
              <ul className="divide-y">
                {porEscola.map(({ escola, pessoas }) => (
                  <li key={escola.id} className="py-3 first:pt-0 last:pb-0">
                    <p className="flex items-center gap-2 text-sm font-bold"><School className="size-4 text-muted-foreground" />{escola.nome}</p>
                    {pessoas.length ? <div className="ml-6 divide-y">{pessoas.map((c) => <Pessoa key={c.user_id} c={c} />)}</div>
                      : <p className="mt-1 ml-6 flex flex-wrap items-center gap-x-3 text-xs text-muted-foreground">Sem diretor(a) com acesso.
                          <Link to="/rede/equipe" className="inline-flex items-center gap-1 font-semibold text-primary"><UserPlus className="size-3.5" /> Convidar</Link></p>}
                  </li>
                ))}
              </ul>
            ) : <Vazio titulo="Nenhuma escola encontrada">Ajuste a busca.</Vazio>}
          </Painel>}
        </div>
      )}
    </>
  )
}

// Planilha de contatos (abre no Excel com acentos)
function exportar(lista: Contato[], escola: Map<string, string>) {
  const linhas = [['Nome', 'Perfil', 'Escola', 'Telefone', 'E-mail'], ...lista.map((c) => [
    c.nome ?? '', NOME_PAPEL[c.papel] ?? c.papel, c.escola_id ? escola.get(c.escola_id) ?? '' : '', c.telefone ? fmtTel(c.telefone) : '', c.email ?? '',
  ])]
  const csv = '\ufeff' + linhas.map((l) => l.map((x) => `"${x.replace(/"/g, '""')}"`).join(';')).join('\r\n')
  const a = document.createElement('a')
  a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }))
  a.download = 'contatos-da-rede.csv'
  a.click()
  URL.revokeObjectURL(a.href)
}

// Arquivo de contatos (.vcf): importa todos de uma vez na agenda do celular
function salvarVcf(lista: Contato[], escola: Map<string, string>) {
  const cartoes = lista.map((c) => [
    'BEGIN:VCARD', 'VERSION:3.0', `FN:${c.nome ?? c.email ?? 'Contato'}`,
    `ORG:${c.escola_id ? escola.get(c.escola_id) ?? '' : 'Secretaria de Educação'}`, `TITLE:${NOME_PAPEL[c.papel] ?? c.papel}`,
    `TEL;TYPE=CELL:+55${c.telefone}`, ...(c.email ? [`EMAIL:${c.email}`] : []), 'END:VCARD',
  ].join('\r\n'))
  const a = document.createElement('a')
  a.href = URL.createObjectURL(new Blob([cartoes.join('\r\n')], { type: 'text/vcard;charset=utf-8' }))
  a.download = 'contatos-da-rede.vcf'
  a.click()
  URL.revokeObjectURL(a.href)
}
