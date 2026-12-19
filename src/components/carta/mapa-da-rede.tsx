import { motion, useReducedMotion } from 'motion/react'
import { useState } from 'react'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import type { Ponto } from '@/lib/dados'
import { FAIXAS, faixa, fmt, tintaSobre } from './escala'

// Assinatura da "Carta da rede": cada escola é um lote, tingido pela distância
// até a referência. Lotes em ordem alfabética; o mosaico entra varrendo do canto.
export function MapaDaRede({ pontos, meta, unidade = '%', casas = 1, escala = 1, onSelecionar }: {
  pontos: Ponto[]
  meta: number
  unidade?: string
  casas?: number
  /** multiplica antes de achar a faixa (ex.: IDEB 0–10 → ×10) */
  escala?: number
  onSelecionar?: (e: Ponto) => void
}) {
  const reduzir = useReducedMotion()
  const [foco, setFoco] = useState<string | null>(null)
  const colunas = 8 // só para o atraso da entrada em diagonal
  const contagem = FAIXAS.map((f) => pontos.filter((e) => faixa(e.valor * escala, meta * escala) === f).length)

  return (
    <div>
      <div
        role="list"
        aria-label="Mapa das escolas da rede"
        className="grid gap-1 sm:gap-1.5"
        style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(2.75rem, 3.75rem))' }}
      >
        {pontos.map((e, i) => {
          const v = e.valor
          const f = faixa(v * escala, meta * escala)
          const apagada = foco !== null && foco !== f.rotulo
          return (
            <Tooltip key={e.id}>
              <TooltipTrigger asChild>
                <motion.button
                  role="listitem"
                  type="button"
                  onClick={() => onSelecionar?.(e)}
                  aria-label={`${e.nome}: ${fmt(v, casas)}${unidade}, referência ${fmt(meta, casas)}${unidade}`}
                  initial={reduzir ? false : { opacity: 0, scale: 0.6, filter: 'blur(4px)' }}
                  animate={{ opacity: apagada ? 0.22 : 1, scale: 1, filter: 'blur(0px)' }}
                  transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1], delay: reduzir ? 0 : ((i % colunas) + Math.floor(i / colunas)) * 0.025 }}
                  whileHover={{ y: -2, transition: { duration: 0.15 } }}
                  className="group relative aspect-square cursor-pointer rounded-[4px] text-[clamp(0.5rem,1.1vw,0.72rem)] font-semibold tabular-nums shadow-[0_1px_0_oklch(0.2_0.04_248/0.18)] outline-offset-1 transition-shadow hover:shadow-[0_6px_14px_-6px_oklch(0.2_0.04_248/0.55)]"
                  style={{ background: f.cor, color: tintaSobre(f.cor) }}
                >
                  <span className="absolute inset-0 grid place-items-center">{unidade ? Math.round(v) : fmt(v, 1)}</span>
                </motion.button>
              </TooltipTrigger>
              <TooltipContent side="top" className="text-xs">
                <p className="font-semibold">{e.nome}</p>
                <p>
                  {fmt(v, casas)}{unidade} · referência {fmt(meta, casas)}{unidade}{e.localizacao ? ` · ${e.localizacao}` : ''}
                </p>
              </TooltipContent>
            </Tooltip>
          )
        })}
      </div>

      {/* Legenda: também filtra o mosaico ao passar o mouse */}
      <ul className="mt-4 flex flex-wrap gap-x-4 gap-y-2 text-xs text-muted-foreground" aria-label="Legenda do mapa">
        {FAIXAS.map((f, i) => (
          <li key={f.rotulo}>
            <button
              type="button"
              onMouseEnter={() => setFoco(f.rotulo)}
              onMouseLeave={() => setFoco(null)}
              onFocus={() => setFoco(f.rotulo)}
              onBlur={() => setFoco(null)}
              className="flex items-center gap-1.5 rounded px-1 py-0.5 hover:text-foreground"
            >
              <span className="size-3 rounded-[3px]" style={{ background: f.cor }} />
              {f.rotulo}
              <span className="tabular-nums text-foreground/70">{contagem[i]}</span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  )
}
