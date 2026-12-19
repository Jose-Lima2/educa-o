import { motion, useReducedMotion } from 'motion/react'
import { coresNiveis, fmt, fmtInt } from './escala'

// Distribuição por níveis numa barra 100%, do nível mais baixo ao mais alto.
export function BarraNiveis({ rotulo, niveis, valores, mostrarContagem = true }: {
  rotulo?: string
  niveis: readonly string[]
  valores: number[]
  mostrarContagem?: boolean
}) {
  const reduzir = useReducedMotion()
  const total = valores.reduce((a, b) => a + b, 0) || 1
  const cores = coresNiveis(niveis.length)
  return (
    <figure>
      {rotulo && (
        <figcaption className="mb-2 flex items-baseline justify-between text-sm">
          <span className="font-medium">{rotulo}</span>
          <span className="text-muted-foreground tabular-nums">{fmtInt(total)} avaliados</span>
        </figcaption>
      )}
      <div className="flex h-8 overflow-hidden rounded-xl" role="img" aria-label={niveis.map((n, i) => `${n}: ${fmt((valores[i]! / total) * 100)}%`).join('; ')}>
        {valores.map((v, i) => {
          const pct = (v / total) * 100
          return (
            <motion.div
              key={niveis[i]}
              className="grid h-full place-items-center overflow-hidden text-[11px] font-semibold tabular-nums"
              style={{ background: cores[i], color: i === 0 || i === valores.length - 1 ? 'oklch(0.99 0.005 232)' : 'oklch(0.22 0.04 248)' }}
              initial={reduzir ? false : { width: 0 }}
              animate={{ width: `${pct}%` }}
              transition={{ duration: 0.7, delay: i * 0.05, ease: [0.16, 1, 0.3, 1] }}
            >
              {pct >= 7 ? `${Math.round(pct)}%` : ''}
            </motion.div>
          )
        })}
      </div>
      <ul className="mt-2.5 grid grid-cols-2 gap-x-4 gap-y-1 text-xs sm:grid-cols-3">
        {niveis.map((n, i) => (
          <li key={n} className="flex items-center gap-1.5 text-muted-foreground">
            <span className="size-2.5 shrink-0 rounded-[3px]" style={{ background: cores[i] }} />
            <span className="truncate">{n}</span>
            {mostrarContagem && <span className="ml-auto text-foreground tabular-nums">{fmtInt(valores[i]!)}</span>}
          </li>
        ))}
      </ul>
    </figure>
  )
}
