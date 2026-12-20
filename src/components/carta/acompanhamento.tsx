import { Download, Search } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { rotuloEdicao, type Escola } from '@/lib/dados'
import { cn } from '@/lib/utils'
import { fmt, fmtInt } from './escala'

export const rotuloKpi = 'text-[0.6875rem] font-bold tracking-[0.12em] text-muted-foreground uppercase'

// Edição padrão: a mais recente com ao menos metade das escolas (a do mês em curso pode estar incompleta)
export function edicaoPadrao(lista: string[], qtd: (e: string) => number) {
  const maximo = Math.max(0, ...lista.map(qtd))
  return lista.findLast((e) => qtd(e) >= maximo / 2)
}

export function Variacao({ atual, antes, className }: { atual?: number; antes?: number; className?: string }) {
  if (atual === undefined || antes === undefined) return null
  const d = atual - antes
  return (
    <span className={cn('font-semibold tabular-nums', d >= 0 ? 'text-[#248a57]' : 'text-[color-mix(in_srgb,var(--h-2),black_25%)]', className)}>
      {d >= 0 ? '▲' : '▼'} {fmt(Math.abs(d))}
    </span>
  )
}

// Linha do tempo da rede: uma barra por edição; clicar troca a edição exibida
export function Evolucao({ serie, atual, onEscolher, rotulos, cores = ['var(--primary)', '#30a46c'] }: {
  serie: { edicao: string; valores: (number | undefined)[] }[]
  atual?: string
  onEscolher: (e: string) => void
  rotulos: string[]
  cores?: string[]
}) {
  return (
    <div>
      <p className="mb-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
        {rotulos.map((r, i) => <span key={r} className="inline-flex items-center gap-1.5"><span className="size-2 rounded-full" style={{ background: cores[i] }} />{r}</span>)}
      </p>
      <ol className="space-y-1">
        {serie.map((s) => (
          <li key={s.edicao}>
            <button
              type="button"
              onClick={() => onEscolher(s.edicao)}
              aria-pressed={s.edicao === atual}
              className={cn('grid w-full grid-cols-[5.5rem_1fr] items-center gap-3 rounded-lg px-2 py-1.5 text-left transition-colors hover:bg-muted', s.edicao === atual && 'bg-muted')}
            >
              <span className={cn('text-xs tabular-nums', s.edicao === atual ? 'font-bold' : 'text-muted-foreground')}>{rotuloEdicao(s.edicao)}</span>
              <span className="space-y-1">
                {s.valores.map((v, i) => (
                  <span key={i} className="flex items-center gap-2">
                    <span className="h-2 flex-1 overflow-hidden rounded-full bg-muted-foreground/10">
                      <span className="block h-full rounded-full" style={{ width: `${v ?? 0}%`, background: cores[i] }} />
                    </span>
                    <span className="w-11 text-right text-xs font-semibold tabular-nums">{v === undefined ? '—' : `${fmt(v)}%`}</span>
                  </span>
                ))}
              </span>
            </button>
          </li>
        ))}
      </ol>
    </div>
  )
}

export type LinhaEscola = { escola: Escola; estudantes: number; colunas: (number | undefined)[]; antes?: number }

// Todas as escolas da edição, com busca, ordenação pela 1ª coluna e planilha
export function TabelaEscolas({ linhas, colunas, arquivo, onSelecionar, rotuloVariacao, unidade = '%' }: {
  linhas: LinhaEscola[]
  colunas: string[]
  arquivo: string
  rotuloVariacao: string
  unidade?: string
  onSelecionar: (e: Escola) => void
}) {
  const [busca, setBusca] = useState('')
  const [crescente, setCrescente] = useState(true)
  const termo = busca.trim().toLocaleLowerCase('pt-BR')
  // IDEB e SAEB não trazem o nº de estudantes por escola: some a coluna
  const comEstudantes = linhas.some((l) => l.estudantes > 0)
  const lista = linhas
    .filter((l) => !termo || l.escola.nome.toLocaleLowerCase('pt-BR').includes(termo))
    .sort((a, b) => ((a.colunas[0] ?? -1) - (b.colunas[0] ?? -1)) * (crescente ? 1 : -1))

  function exportar() {
    const cab = ['Escola', 'INEP', ...(comEstudantes ? ['Estudantes'] : []), ...colunas, rotuloVariacao]
    const corpo = lista.map((l) => [l.escola.nome, l.escola.codigo_inep ?? '', ...(comEstudantes ? [l.estudantes] : []), ...l.colunas.map((v) => v === undefined ? '' : fmt(v)), l.antes === undefined || l.colunas[0] === undefined ? '' : fmt(l.colunas[0] - l.antes)])
    const csv = '﻿' + [cab, ...corpo].map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(';')).join('\n')
    const a = document.createElement('a')
    a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }))
    a.download = arquivo
    a.click()
    URL.revokeObjectURL(a.href)
  }

  return (
    <div>
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <label className="relative block w-full sm:w-72">
          <Search className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="Buscar escola" className="pl-10" aria-label="Buscar escola" />
        </label>
        <Button variant="outline" className="h-10" onClick={() => setCrescente(!crescente)}>{crescente ? 'Menor resultado primeiro' : 'Maior resultado primeiro'}</Button>
        <Button variant="outline" className="h-10 sm:ml-auto" onClick={exportar}><Download /> Planilha</Button>
      </div>
      <div className="-mx-5 overflow-x-auto sm:-mx-6">
        <table className="w-full min-w-[36rem] text-sm">
          <thead>
            <tr className="border-y text-left text-xs text-muted-foreground [&>th]:px-3 [&>th]:py-2 [&>th]:font-semibold [&>th:first-child]:pl-5 sm:[&>th:first-child]:pl-6 [&>th:last-child]:pr-5 sm:[&>th:last-child]:pr-6">
              <th>Escola</th>{comEstudantes && <th className="text-right">Estudantes</th>}
              {colunas.map((c) => <th key={c} className="text-right">{c}</th>)}
              <th className="text-right">{rotuloVariacao}</th>
            </tr>
          </thead>
          <tbody className="divide-y">
            {lista.map((l) => (
              <tr key={l.escola.id} onClick={() => onSelecionar(l.escola)} className="cursor-pointer transition-colors hover:bg-muted [&>td]:px-3 [&>td]:py-2.5 [&>td:first-child]:pl-5 sm:[&>td:first-child]:pl-6 [&>td:last-child]:pr-5 sm:[&>td:last-child]:pr-6">
                <td className="font-medium">{l.escola.nome}</td>
                {comEstudantes && <td className="text-right tabular-nums text-muted-foreground">{fmtInt(l.estudantes)}</td>}
                {l.colunas.map((v, i) => <td key={i} className={cn('text-right tabular-nums', i === 0 && 'font-semibold')}>{v === undefined ? '—' : `${fmt(v)}${unidade}`}</td>)}
                <td className="text-right"><Variacao atual={l.colunas[0]} antes={l.antes} /></td>
              </tr>
            ))}
          </tbody>
        </table>
        {!lista.length && <p className="px-6 py-4 text-sm text-muted-foreground">Nenhuma escola encontrada.</p>}
      </div>
    </div>
  )
}

export function Kpi({ rotulo, valor, nota }: { rotulo: string; valor: ReactNode; nota?: ReactNode }) {
  return (
    <div>
      <dt className={rotuloKpi}>{rotulo}</dt>
      <dd className="mt-1.5 text-2xl font-bold tabular-nums">{valor}</dd>
      {nota && <p className="mt-0.5 text-xs text-muted-foreground">{nota}</p>}
    </div>
  )
}

export const faixaKpi = 'cartao mb-5 grid grid-cols-2 overflow-hidden lg:grid-cols-4 [&>div]:px-5 [&>div]:py-4 sm:[&>div]:px-6 [&>div:nth-child(odd)]:border-r [&>div:nth-child(-n+2)]:border-b lg:[&>div]:border-b-0 lg:[&>div:not(:last-child)]:border-r'
