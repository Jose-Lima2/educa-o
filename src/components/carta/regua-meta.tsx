import { motion, useReducedMotion } from 'motion/react'
import { faixa, fmt } from './escala'
import { Numero } from './numero'

// Régua de altitude: resultado × meta do ano × meta final, numa escala 0–100.
export function ReguaMeta({ rotulo, resultado, meta, metaFinal, anoMeta, anoFinal, unidade = '%', max = 100, casas = 1 }: {
  rotulo: string
  resultado: number
  meta: number
  metaFinal?: number
  anoMeta: number
  anoFinal?: number
  unidade?: string
  max?: number
  casas?: number
}) {
  const reduzir = useReducedMotion()
  const f = faixa(resultado, meta)
  const pos = (v: number) => `${Math.min(100, (v / max) * 100)}%`
  const dif = resultado - meta

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-3">
        <div>
          <p className="text-sm text-muted-foreground">{rotulo}</p>
          <p className="mt-1 text-5xl font-semibold leading-none tracking-[-0.03em]">
            <Numero valor={resultado} casas={casas} sufixo={unidade} />
          </p>
        </div>
        <dl className="flex gap-8 text-sm">
          <div>
            <dt className="text-muted-foreground">Meta {anoMeta}</dt>
            <dd className="text-xl font-semibold tabular-nums">{fmt(meta, casas)}{unidade}</dd>
          </div>
          <div>
            <dt className="text-muted-foreground">Diferença</dt>
            <dd className="text-xl font-semibold tabular-nums" style={{ color: dif < 0 ? 'oklch(0.5 0.15 40)' : 'oklch(0.45 0.1 172)' }}>
              {dif > 0 ? '+' : ''}{fmt(dif, casas)} p.p.
            </dd>
          </div>
          {metaFinal !== undefined && (
            <div>
              <dt className="text-muted-foreground">Meta {anoFinal}</dt>
              <dd className="text-xl font-semibold tabular-nums">{fmt(metaFinal, casas)}{unidade}</dd>
            </div>
          )}
        </dl>
      </div>

      <div className="relative mt-6 h-10" aria-hidden>
        {/* marcas de 10 em 10, como a régua de uma carta */}
        <div className="absolute inset-x-0 top-3 h-3 rounded-full bg-muted" />
        {Array.from({ length: 11 }, (_, i) => (
          <span key={i} className="absolute top-7 -translate-x-1/2 text-[10px] text-muted-foreground tabular-nums" style={{ left: `${i * 10}%` }}>
            {i % 2 === 0 ? (max / 10) * i : ''}
          </span>
        ))}
        <motion.div
          className="absolute top-3 left-0 h-3 rounded-full"
          style={{ background: f.cor }}
          initial={reduzir ? false : { width: 0 }}
          animate={{ width: pos(resultado) }}
          transition={{ duration: 0.8, ease: [0.16, 1, 0.3, 1] }}
        />
        <span className="absolute top-1 h-7 w-0.5 -translate-x-1/2 rounded bg-foreground" style={{ left: pos(meta) }} />
        <span className="absolute -top-3 -translate-x-1/2 text-[10px] font-semibold" style={{ left: pos(meta) }}>meta</span>
        {metaFinal !== undefined && (
          <span className="absolute top-1 h-7 w-0 -translate-x-1/2 border-l-2 border-dashed border-foreground/50" style={{ left: pos(metaFinal) }} />
        )}
      </div>
    </div>
  )
}
