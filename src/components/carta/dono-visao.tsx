import { ArrowRight, Check, Target } from 'lucide-react'
import { Link } from 'react-router'
import { FAIXAS, faixa, fmt, fmtInt } from './escala'
import { Painel, Vazio } from './painel'
import { COR_SELO, NOME_SELO, SITUACAO, type Cliente, type MunicipioPa } from '@/lib/dono'

const iniciais = (nome: string) => nome.split(/\s+/).filter((p) => p.length > 2).map((p) => p[0]).join('').slice(0, 2).toUpperCase()
const DIA = 864e5

// Passos de implantação: o que falta para o cliente usar a plataforma de verdade
function passos(c: Cliente) {
  return [
    { nome: 'valor do contrato', ok: Number(c.contrato?.valor_mensal ?? 0) > 0 },
    { nome: 'gestão convidada', ok: c.pessoas > 0 },
    { nome: 'primeiro acesso', ok: c.pessoas > c.aguardando },
    { nome: 'escolas importadas', ok: c.escolas > 0 },
    { nome: 'uso nos 30 dias', ok: c.ativos30 > 0 },
  ]
}

export function SaudeClientes({ clientes }: { clientes: Cliente[] }) {
  const lista = clientes.filter((c) => c.situacao !== 'encerrado')
  return (
    <Painel titulo="Saúde dos clientes" descricao="Implantação de cada rede, do contrato ao uso diário" acoes={<Link to="/dono/municipios" className="inline-flex items-center gap-1.5 text-sm font-semibold text-primary">Contratos <ArrowRight className="size-4" /></Link>}>
      {lista.length ? (
        <ul className="grid grid-cols-1 gap-2.5">
          {lista.map((c) => {
            const p = passos(c)
            const feitos = p.filter((x) => x.ok).length
            const pct = Math.round((feitos / p.length) * 100)
            const falta = p.filter((x) => !x.ok).map((x) => x.nome)
            return (
              <li key={c.id} className="flex min-w-0 items-center gap-3.5 rounded-2xl bg-muted/70 p-3.5">
                <span className="grid size-10 shrink-0 place-items-center rounded-full bg-card text-xs font-bold text-primary shadow-[0_0_0_1px_rgb(0_0_0/.06)]">{iniciais(c.nome)}</span>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-3">
                    <p className="truncate font-semibold">{c.nome}</p>
                    {falta.length ? <span className="shrink-0 text-xs font-medium" style={{ color: SITUACAO[c.situacao].cor }}>{SITUACAO[c.situacao].nome}</span>
                      : <span className="inline-flex shrink-0 items-center gap-1 text-xs font-semibold text-[var(--h-6)]"><Check className="size-3.5" /> Completo</span>}
                  </div>
                  <div className="mt-2 flex items-center gap-3">
                    <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-card">
                      <div className="h-full rounded-full transition-[width] duration-700" style={{ width: `${pct}%`, background: pct === 100 ? 'var(--h-6)' : 'var(--primary)' }} />
                    </div>
                    <span className="w-9 text-right text-xs font-semibold tabular-nums">{pct}%</span>
                  </div>
                  {falta.length > 0 && <p className="mt-1.5 truncate text-xs text-muted-foreground">Falta: {falta.join(', ')}</p>}
                </div>
              </li>
            )
          })}
        </ul>
      ) : <Vazio titulo="Nenhum cliente ainda">Importe o primeiro município pelo mapa do Pará.</Vazio>}
    </Painel>
  )
}

// Retrato do estado no ICA: quantos chegaram à meta, média ponderada e selos
export function PanoramaIca({ municipios }: { municipios: MunicipioPa[] }) {
  const com = municipios.filter((m) => m.icaAtual !== undefined && m.metaAtual !== undefined)
  if (!com.length) return null
  const ano = Math.max(...com.map((m) => m.anoIca ?? 0))
  const naMeta = com.filter((m) => m.icaAtual! >= m.metaAtual!).length
  const peso = com.reduce((a, m) => a + (m.matriculas ?? 0), 0)
  const media = peso ? com.reduce((a, m) => a + m.icaAtual! * (m.matriculas ?? 0), 0) / peso : com.reduce((a, m) => a + m.icaAtual!, 0) / com.length
  const porFaixa = FAIXAS.map((f) => ({ ...f, qtd: com.filter((m) => faixa(m.icaAtual!, m.metaAtual!).rotulo === f.rotulo).length }))
  const selos = (['ouro', 'prata', 'bronze'] as const).map((s) => ({ s, qtd: municipios.filter((m) => m.seloAtual === s).length }))

  return (
    <Painel titulo={`Alfabetização no Pará · ICA ${ano}`} descricao="Onde o estado está e quanto falta para a meta">
      <dl className="grid grid-cols-3 gap-4">
        <div><dt className="text-[0.6875rem] font-bold tracking-[0.12em] text-muted-foreground uppercase">Média do estado</dt><dd className="mt-1 text-[1.75rem] leading-none font-bold tracking-[-0.02em] tabular-nums">{fmt(media)}%</dd></div>
        <div><dt className="text-[0.6875rem] font-bold tracking-[0.12em] text-muted-foreground uppercase">Na meta</dt><dd className="mt-1 text-[1.75rem] leading-none font-bold tracking-[-0.02em] tabular-nums">{naMeta}<span className="text-base text-muted-foreground">/{com.length}</span></dd></div>
        <div><dt className="text-[0.6875rem] font-bold tracking-[0.12em] text-muted-foreground uppercase">Abaixo</dt><dd className="mt-1 text-[1.75rem] leading-none font-bold tracking-[-0.02em] text-[var(--h-2)] tabular-nums">{com.length - naMeta}</dd></div>
      </dl>

      <div className="mt-6 flex h-3 overflow-hidden rounded-full" role="img" aria-label={porFaixa.map((f) => `${f.rotulo}: ${f.qtd}`).join(', ')}>
        {porFaixa.filter((f) => f.qtd).map((f) => <div key={f.rotulo} style={{ flex: f.qtd, background: f.cor }} className="border-r-2 border-card last:border-0" />)}
      </div>
      <ul className="mt-3 grid grid-cols-2 gap-x-4 gap-y-1.5 text-xs sm:grid-cols-3">
        {porFaixa.map((f) => (
          <li key={f.rotulo} className="flex items-center gap-1.5"><span className="size-2.5 rounded-full" style={{ background: f.cor }} />{f.rotulo}<b className="ml-auto font-semibold tabular-nums sm:ml-1">{f.qtd}</b></li>
        ))}
      </ul>

      <div className="mt-6 flex flex-wrap items-center gap-2 border-t pt-4 text-sm">
        <span className="mr-1 text-[0.6875rem] font-bold tracking-[0.12em] text-muted-foreground uppercase">Selo CNCA</span>
        {selos.map(({ s, qtd }) => (
          <span key={s} className="inline-flex items-center gap-1.5 rounded-full bg-muted px-3 py-1 text-xs font-semibold"><span className="size-2.5 rounded-full" style={{ background: COR_SELO[s] }} />{NOME_SELO[s]} {qtd}</span>
        ))}
      </div>
    </Painel>
  )
}

// Prospecção: redes grandes e longe da meta são as que mais precisam (e mais ganham) com a plataforma
export function Oportunidades({ municipios }: { municipios: MunicipioPa[] }) {
  const alvos = municipios
    .filter((m) => !m.cliente && m.icaAtual !== undefined && m.metaAtual !== undefined && m.matriculas)
    .map((m) => ({ m, gap: m.metaAtual! - m.icaAtual!, nota: m.matriculas! * Math.max(1, m.metaAtual! - m.icaAtual! + 5) }))
    .sort((a, b) => b.nota - a.nota)
    .slice(0, 6)
  if (!alvos.length) return null
  return (
    <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
      {alvos.map(({ m, gap }, i) => (
        <li key={m.codigo_ibge}>
          <Link to={`/dono/mapa?m=${m.codigo_ibge}`} className="cartao group flex h-full flex-col p-5 transition-shadow hover:shadow-[0_0_0_1px_rgb(0_102_204/.35),0_8px_24px_-12px_rgb(0_102_204/.35)]">
            <div className="flex items-start justify-between gap-3">
              <span className="grid size-9 place-items-center rounded-full bg-[#e8f2fd] text-sm font-bold text-primary tabular-nums">{i + 1}</span>
              <ArrowRight className="size-4 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:text-primary" />
            </div>
            <p className="mt-3 font-bold tracking-[-0.01em]">{m.nome}</p>
            <p className="text-xs text-muted-foreground">{m.dre ? `DRE ${m.dre}` : m.regiao ?? 'Pará'}</p>
            <dl className="mt-4 grid grid-cols-2 gap-3 border-t pt-3 text-sm">
              <div><dt className="text-[0.625rem] font-bold tracking-[0.12em] text-muted-foreground uppercase">Matrículas</dt><dd className="font-semibold tabular-nums">{fmtInt(m.matriculas!)}</dd></div>
              <div><dt className="text-[0.625rem] font-bold tracking-[0.12em] text-muted-foreground uppercase">ICA × meta</dt><dd className="font-semibold tabular-nums">{fmt(m.icaAtual!)}% <span className="font-normal text-muted-foreground">/ {fmt(m.metaAtual!)}%</span></dd></div>
            </dl>
            <span className={`mt-3 inline-flex w-fit items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold ${gap > 0 ? 'bg-[color-mix(in_srgb,var(--h-2)_14%,transparent)] text-[color-mix(in_srgb,var(--h-2),black_35%)]' : 'bg-[color-mix(in_srgb,var(--h-6)_12%,transparent)] text-[var(--h-6)]'}`}>
              <Target className="size-3.5" />{gap > 0 ? `${fmt(gap)} p.p. abaixo da meta` : 'Na meta: manter o resultado'}
            </span>
          </Link>
        </li>
      ))}
    </ul>
  )
}

// Contratos que vencem nos próximos 120 dias
export function Renovacoes({ clientes }: { clientes: Cliente[] }) {
  const hoje = Date.now()
  const lista = clientes
    .filter((c) => c.situacao !== 'encerrado' && c.contrato?.fim)
    .map((c) => ({ c, fim: new Date(c.contrato!.fim + 'T12:00:00').getTime() }))
    .filter((x) => x.fim - hoje < 120 * DIA)
    .sort((a, b) => a.fim - b.fim)
  return (
    <div className="border-t px-6 py-4">
      <p className="text-[0.6875rem] font-bold tracking-[0.12em] text-muted-foreground uppercase">Renovações · 120 dias</p>
      {lista.length ? (
        <ul className="mt-2 grid gap-1.5 text-sm">
          {lista.map(({ c, fim }) => {
            const dias = Math.round((fim - hoje) / DIA)
            return (
              <li key={c.id} className="flex items-center justify-between gap-3">
                <span className="truncate font-medium">{c.nome}</span>
                <span className={`shrink-0 text-xs font-semibold ${dias < 30 ? 'text-[var(--h-2)]' : 'text-muted-foreground'}`}>{dias < 0 ? `venceu há ${-dias} dias` : `em ${dias} dias`}</span>
              </li>
            )
          })}
        </ul>
      ) : <p className="mt-1 text-sm text-muted-foreground">Nenhum contrato vence nesse período.</p>}
    </div>
  )
}
