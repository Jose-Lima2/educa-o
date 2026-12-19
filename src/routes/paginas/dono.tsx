import { AlertTriangle, ArrowRight, Check, Plus, SquareKanban, Trophy, CalendarClock, CircleUserRound, DownloadCloud, TrendingDown, UserX } from 'lucide-react'
import type { ReactNode } from 'react'
import { Link } from 'react-router'
import { ListaAtividade } from '@/components/carta/atividade'
import { CabecalhoPagina } from '@/components/carta/cabecalho'
import { Entrada } from '@/components/carta/entrada'
import { ErroForm } from '@/components/carta/campo'
import { fmt } from '@/components/carta/escala'
import { MapaPara } from '@/components/carta/mapa-para'
import { Numero } from '@/components/carta/numero'
import { Painel, Secao, Vazio } from '@/components/carta/painel'
import { Oportunidades, PanoramaIca, Renovacoes, SaudeClientes } from '@/components/carta/dono-visao'
import { useMeuNome, useSessao } from '@/lib/sessao'
import { resumoFunil, useFunil } from '@/lib/funil'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { useImportar, usePara, type Cliente, type MunicipioPa } from '@/lib/dono'

const moeda = (v: number) => v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 })
const DIA = 864e5

// Panorama do Pará ainda não carregado: o dono puxa do Power BI com um clique
export function PanoramaVazio() {
  const importar = useImportar()
  return (
    <Vazio titulo="Panorama do Pará ainda não carregado">
      Traga do painel público do Alfabetiza Pará os 144 municípios, com ICA, metas e selo.
      <span className="mt-4 flex flex-col items-center gap-2">
        <Button disabled={importar.isPending} onClick={() => importar.mutate({ acao: 'panorama' })}>
          <DownloadCloud /> {importar.isPending ? 'Carregando…' : 'Carregar panorama do Pará'}
        </Button>
        <ErroForm>{importar.error?.message}</ErroForm>
      </span>
    </Vazio>
  )
}

type Alerta = { icone: ReactNode; texto: ReactNode; para: string }
function alertas(clientes: Cliente[], porIbge: Map<string, MunicipioPa>): Alerta[] {
  const lista: Alerta[] = []
  const hoje = Date.now()
  for (const c of clientes) {
    if (c.situacao === 'encerrado') continue
    const fim = c.contrato?.fim ? new Date(c.contrato.fim + 'T12:00:00').getTime() : null
    if (fim && fim - hoje < 60 * DIA) lista.push({ icone: <CalendarClock />, texto: <><b>{c.nome}</b>: contrato {fim < hoje ? 'venceu' : 'vence'} em {new Date(fim).toLocaleDateString('pt-BR')}</>, para: '/dono/municipios' })
    if (!c.pessoas) lista.push({ icone: <CircleUserRound />, texto: <><b>{c.nome}</b>: ninguém da gestão foi convidado ainda</>, para: '/dono/municipios' })
    else if (c.aguardando) lista.push({ icone: <CircleUserRound />, texto: <><b>{c.nome}</b>: {c.aguardando} {c.aguardando > 1 ? 'convites aguardando' : 'convite aguardando'} o primeiro acesso</>, para: '/dono/municipios' })
    else if (!c.ativos30) lista.push({ icone: <UserX />, texto: <><b>{c.nome}</b>: ninguém entrou nos últimos 30 dias</>, para: '/dono/municipios' })
    if (!c.escolas) lista.push({ icone: <DownloadCloud />, texto: <><b>{c.nome}</b>: sem escolas nem resultados importados</>, para: '/dono/mapa' })
    const p = porIbge.get(c.codigo_ibge)
    if (p?.icaAtual !== undefined && p.metaAtual !== undefined && p.icaAtual < p.metaAtual)
      lista.push({ icone: <TrendingDown />, texto: <><b>{c.nome}</b>: ICA {p.anoIca} de {fmt(p.icaAtual)}%, abaixo da meta de {fmt(p.metaAtual)}%</>, para: '/dono/ranking' })
  }
  return lista
}

export default function VisaoDono() {
  const { carregando, municipios, clientes } = usePara()
  const { sessao } = useSessao()
  const funil = resumoFunil(useFunil().data ?? [])
  const meuNome = useMeuNome(sessao?.user.id)
  if (carregando) return <Skeleton className="h-[40rem]" />
  const porIbge = new Map(municipios.map((m) => [m.codigo_ibge, m]))
  const vigentes = clientes.filter((c) => c.situacao === 'ativo' || c.situacao === 'implantacao')
  const receita = clientes.filter((c) => c.situacao === 'ativo').reduce((a, c) => a + Number(c.contrato?.valor_mensal ?? 0), 0)
  const matriculasPa = municipios.reduce((a, m) => a + (m.matriculas ?? 0), 0)
  const matriculasClientes = vigentes.reduce((a, c) => a + (porIbge.get(c.codigo_ibge)?.matriculas ?? 0), 0)
  const pessoas = clientes.reduce((a, c) => a + c.pessoas, 0)
  const ativos = clientes.reduce((a, c) => a + c.ativos30, 0)
  const lista = alertas(clientes, porIbge)

  const ativosN = clientes.filter((c) => c.situacao === 'ativo').length
  const implantacao = clientes.filter((c) => c.situacao === 'implantacao').length
  const aguardando = clientes.reduce((a, c) => a + c.aguardando, 0)

  const hora = new Date().getHours()
  const saudacao = `${hora < 12 ? 'Bom dia' : hora < 18 ? 'Boa tarde' : 'Boa noite'}${meuNome ? `, ${meuNome.split(' ')[0]}` : ''}`

  return (
    <>
      <CabecalhoPagina
        titulo={saudacao}
        descricao="Clientes, receita, saúde das redes e onde crescer no Pará."
        filtros={<>
          <Button asChild variant="outline" className="h-10 px-5"><Link to="/dono/ranking"><Trophy /> Ranking</Link></Button>
          <Button asChild className="h-10 px-5"><Link to="/dono/mapa"><Plus /> Importar município</Link></Button>
        </>}
      />

      {lista.length > 0 && (
        <Entrada>
          <a href="#atencao" className="flex items-center gap-4 rounded-[24px] bg-[#1d1d1f] px-5 py-4 text-white transition-colors hover:bg-[#2c2c2e]">
            <span className="grid size-10 shrink-0 place-items-center rounded-full bg-[#2997ff] text-white"><AlertTriangle className="size-5" /></span>
            <span className="min-w-0">
              <span className="block text-[0.95rem] font-semibold">Pontos de atenção</span>
              <span className="block truncate text-sm text-white/70 underline decoration-white/30 underline-offset-4">{lista.length} {lista.length > 1 ? 'pontos pedem' : 'ponto pede'} ação nos municípios clientes</span>
            </span>
            <ArrowRight className="ml-auto size-4 shrink-0 text-white/60" />
          </a>
        </Entrada>
      )}

      <Entrada ordem={1} className="mt-5 grid grid-cols-1 gap-5 xl:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
        {/* Destaque: o alcance da plataforma no Pará */}
        <section className="relative isolate overflow-hidden rounded-[24px] bg-[linear-gradient(135deg,#0a84ff,#0066cc_55%,#0052a3)] p-6 text-white sm:p-7">
          <span aria-hidden className="absolute -top-24 -right-20 -z-10 size-80 rounded-full bg-white/[0.07]" />
          <span aria-hidden className="absolute -right-6 -bottom-32 -z-10 size-72 rounded-full bg-white/[0.05]" />
          <span className="inline-flex items-center gap-2 rounded-full bg-white/15 px-3 py-1 text-xs font-semibold ring-1 ring-white/20">
            <span className="size-1.5 rounded-full bg-white" />{vigentes.length} {vigentes.length === 1 ? 'município cliente' : 'municípios clientes'}
          </span>
          <p className="mt-6 text-[0.6875rem] font-bold tracking-[0.14em] text-white/75 uppercase">Alunos do 1º e 2º ano nas redes clientes</p>
          <p className="mt-1 text-[clamp(2.5rem,1.6rem+3vw,4rem)] leading-none font-bold tracking-[-0.035em] tabular-nums"><Numero valor={matriculasClientes} casas={0} /></p>
          <p className="mt-3 text-sm text-white/75">{matriculasPa ? `${fmt((matriculasClientes / matriculasPa) * 100)}% das matrículas do Pará nessa etapa` : 'Carregue o panorama do Pará para ver a cobertura'}</p>
          {matriculasPa > 0 && (
            <div className="mt-4 h-1.5 overflow-hidden rounded-full bg-white/20" aria-hidden>
              <div className="h-full rounded-full bg-white" style={{ width: `${Math.max(1.5, (matriculasClientes / matriculasPa) * 100)}%` }} />
            </div>
          )}
          <dl className="mt-6 grid grid-cols-3 gap-4 border-t border-white/20 pt-5">
            <div><dt className="text-[0.625rem] font-bold tracking-[0.12em] text-white/70 uppercase">Cobertura</dt><dd className="mt-1 text-xl font-bold tabular-nums sm:text-2xl">{vigentes.length}<span className="text-base text-white/60">/{municipios.length || 144}</span></dd></div>
            <div><dt className="text-[0.625rem] font-bold tracking-[0.12em] text-white/70 uppercase">Uso 30 dias</dt><dd className="mt-1 text-xl font-bold tabular-nums sm:text-2xl">{ativos}<span className="text-base text-white/60">/{pessoas}</span></dd></div>
            <div><dt className="text-[0.625rem] font-bold tracking-[0.12em] text-white/70 uppercase">Convites</dt><dd className="mt-1 text-xl font-bold tabular-nums sm:text-2xl">{aguardando}</dd></div>
          </dl>
        </section>

        {/* Comercial: contratos, receita e renovações */}
        <section className="cartao flex flex-col overflow-hidden">
          <header className="flex items-start justify-between gap-3 px-6 pt-5 pb-4">
            <div>
              <h2 className="text-[1.0625rem] font-bold tracking-[-0.02em]">Comercial</h2>
              <p className="text-sm text-muted-foreground">Contratos e receita recorrente</p>
            </div>
            <Link to="/dono/municipios" className="inline-flex items-center gap-1.5 text-sm font-semibold text-primary">Contratos <ArrowRight className="size-4" /></Link>
          </header>
          <dl className="grid grid-cols-2 border-t [&>div]:px-6 [&>div]:py-4 [&>div:nth-child(odd)]:border-r [&>div:nth-child(-n+2)]:border-b">
            <div><dt className="text-[0.6875rem] font-bold tracking-[0.12em] text-muted-foreground uppercase">Receita mensal</dt><dd className="mt-1.5 text-2xl font-bold tracking-[-0.02em] tabular-nums">{moeda(receita)}</dd></div>
            <div><dt className="text-[0.6875rem] font-bold tracking-[0.12em] text-muted-foreground uppercase">Por ano</dt><dd className="mt-1.5 text-2xl font-bold tracking-[-0.02em] tabular-nums">{moeda(receita * 12)}</dd></div>
            <div><dt className="text-[0.6875rem] font-bold tracking-[0.12em] text-muted-foreground uppercase">Ativos</dt><dd className="mt-1.5 text-2xl font-bold tabular-nums">{ativosN}</dd></div>
            <div><dt className="text-[0.6875rem] font-bold tracking-[0.12em] text-muted-foreground uppercase">Em implantação</dt><dd className="mt-1.5 text-2xl font-bold tabular-nums">{implantacao}</dd></div>
          </dl>
          <Link to="/dono/funil" className="group flex items-center gap-3 border-t px-6 py-4 transition-colors hover:bg-muted/60">
            <span className="grid size-9 shrink-0 place-items-center rounded-full bg-[#e8f2fd] text-primary"><SquareKanban className="size-4" /></span>
            <span className="min-w-0 flex-1">
              <span className="block text-[0.6875rem] font-bold tracking-[0.12em] text-muted-foreground uppercase">Funil de vendas</span>
              <span className="block truncate text-sm font-semibold">{funil.abertos ? `${moeda(funil.emNegociacao)}/mês em ${funil.abertos} ${funil.abertos === 1 ? 'rede' : 'redes'}` : 'Nenhuma negociação aberta'}{funil.atrasados > 0 && <span className="text-[var(--h-2)]"> · {funil.atrasados} {funil.atrasados === 1 ? 'passo atrasado' : 'passos atrasados'}</span>}</span>
            </span>
            <ArrowRight className="size-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:text-primary" />
          </Link>
          <Renovacoes clientes={clientes} />
        </section>
      </Entrada>

      <Secao titulo="Clientes" />
      <Entrada ordem={2} className="grid grid-cols-1 items-start gap-5 xl:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)]">
        <SaudeClientes clientes={clientes} />
        <Painel id="atencao" className="scroll-mt-24" titulo="Pede atenção" descricao={lista.length ? `${lista.length} ${lista.length > 1 ? 'pontos' : 'ponto'} nos municípios clientes` : 'Tudo em dia nos municípios clientes'}>
          {lista.length ? (
            <ul className="divide-y">
              {lista.map((a, i) => (
                <li key={i}>
                  <Link to={a.para} className="group flex items-center gap-3 py-2.5 text-sm [&_svg]:size-4 [&_svg]:shrink-0">
                    <span className="text-[var(--h-2)]">{a.icone}</span>
                    <span className="min-w-0 flex-1 [&_b]:font-semibold">{a.texto}</span>
                    <ArrowRight className="text-muted-foreground opacity-0 transition-opacity group-hover:opacity-100" />
                  </Link>
                </li>
              ))}
            </ul>
          ) : <p className="flex items-center gap-2 text-sm text-muted-foreground"><Check className="size-4" /> Nenhum alerta.</p>}
        </Painel>
      </Entrada>

      <Secao titulo="O Pará" />
      <Entrada ordem={3} className="grid grid-cols-1 items-start gap-5 xl:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)]">
        {municipios.length ? <PanoramaIca municipios={municipios} /> : <Painel titulo="Panorama do Pará"><PanoramaVazio /></Painel>}
        <Painel titulo="Onde estamos" acoes={<Link to="/dono/mapa" className="inline-flex items-center gap-1.5 text-sm font-semibold text-primary">Abrir mapa <ArrowRight className="size-4" /></Link>}>
          {municipios.length ? <MapaPara municipios={municipios} modo="situacao" compacto /> : <PanoramaVazio />}
        </Painel>
      </Entrada>

      {municipios.length > 0 && (
        <>
          <div className="mt-9 mb-4 flex items-end justify-between gap-4">
            <div>
              <h2 className="text-[0.6875rem] font-bold tracking-[0.14em] text-muted-foreground uppercase">Onde crescer</h2>
              <p className="mt-1 text-sm text-muted-foreground">Redes que ainda não são clientes, com mais alunos e mais distância da meta.</p>
            </div>
            <Link to="/dono/ranking" className="inline-flex shrink-0 items-center gap-1.5 text-sm font-semibold text-primary">Ranking <ArrowRight className="size-4" /></Link>
          </div>
          <Entrada ordem={4}><Oportunidades municipios={municipios} /></Entrada>
        </>
      )}

      <Secao titulo="Movimento" />
      <Entrada ordem={5}>
        <Painel titulo="Atividade recente" acoes={<Link to="/dono/atividade" className="inline-flex items-center gap-1.5 text-sm font-semibold text-primary">Ver tudo <ArrowRight className="size-4" /></Link>}>
          <ListaAtividade limite={8} />
        </Painel>
      </Entrada>
    </>
  )
}
