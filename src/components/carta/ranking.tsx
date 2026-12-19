import { ArrowDownUp } from 'lucide-react'
import { useMemo, useState } from 'react'
import type { Ponto } from '@/lib/dados'
import { faixa, fmt } from './escala'

// Tabela de escolas ordenável; por padrão, as mais distantes da meta primeiro.
export function RankingEscolas({ pontos, meta, rotuloMeta = 'Até a referência', unidade = '%', casas = 1, escala = 1, limite, onSelecionar }: {
  pontos: Ponto[]
  meta: number
  rotuloMeta?: string
  unidade?: string
  casas?: number
  escala?: number
  limite?: number
  onSelecionar?: (e: Ponto) => void
}) {
  const [asc, setAsc] = useState(true)
  const linhas = useMemo(() => {
    const l = [...pontos].sort((a, b) => (asc ? a.valor - b.valor : b.valor - a.valor))
    return limite ? l.slice(0, limite) : l
  }, [pontos, asc, limite])

  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <thead>
          <tr className="border-b text-left text-xs text-muted-foreground">
            <th className="py-2 pr-3 font-medium">Escola</th>
            <th className="py-2 pr-3 text-right font-medium">
              <button type="button" onClick={() => setAsc(!asc)} className="inline-flex items-center gap-1 hover:text-foreground">
                Resultado <ArrowDownUp className="size-3" />
              </button>
            </th>
            <th className="w-[34%] py-2 font-medium">{rotuloMeta} ({fmt(meta, casas)}{unidade})</th>
          </tr>
        </thead>
        <tbody>
          {linhas.map((e) => {
            const v = e.valor
            const f = faixa(v * escala, meta * escala)
            const dif = v - meta
            return (
              <tr
                key={e.id}
                className="border-b border-border/60 transition-colors last:border-0 hover:bg-accent/60"
              >
                <td className="py-2.5 pr-3">
                  <button type="button" className="text-left font-medium hover:underline underline-offset-4" onClick={() => onSelecionar?.(e)}>
                    {e.nome}
                  </button>
                  <span className="block text-xs text-muted-foreground">INEP {e.codigo_inep ?? '—'}{e.localizacao ? ` · ${e.localizacao}` : ''}</span>
                </td>
                <td className="py-2.5 pr-3 text-right font-semibold tabular-nums">{fmt(v, casas)}{unidade}</td>
                <td className="py-2.5">
                  <div className="flex items-center gap-2">
                    <div className="relative h-2 flex-1 rounded-full bg-muted">
                      <div className="absolute inset-y-0 left-0 rounded-full" style={{ width: `${Math.min(100, (v / Math.max(meta, 1)) * 100)}%`, background: f.cor }} />
                    </div>
                    <span className="w-16 text-right text-xs tabular-nums" style={{ color: dif < 0 ? 'oklch(0.5 0.15 40)' : 'oklch(0.45 0.1 172)' }}>
                      {dif > 0 ? '+' : ''}{fmt(dif, casas)}
                    </span>
                  </div>
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}
