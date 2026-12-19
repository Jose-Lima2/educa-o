import { useQuery } from '@tanstack/react-query'
import { motion, useReducedMotion } from 'motion/react'

type Malha = { largura: number; altura: number; municipios: Record<string, string> }
// Cores da escala de resultado do próprio app (do mais distante ao acima da meta)
const TONS = ['#e8684a', '#f0a04b', '#f3c95c', '#8fcf8a', '#3fae95', '#2f86c8', '#0066cc', '#5fb0e8']
const hash = (s: string) => [...s].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7)
const curva = [0.16, 1, 0.3, 1] as const

// Lado direito do login, de ponta a ponta: o Pará se monta de oeste para leste
// em cores e uma faixa de luz atravessa uma vez. O mapa encolhe com a altura e nunca cobre a legenda.
export function LoginMapa() {
  const reduzir = useReducedMotion()
  const malha = useQuery({
    queryKey: ['malha-pa'],
    queryFn: async () => (await import('@/assets/pa-municipios.json')).default as Malha,
    staleTime: Infinity,
  })
  const m = malha.data
  return (
    <div className="flex h-full flex-col overflow-hidden bg-[#eaf2fb] p-[clamp(1rem,2vw,2.25rem)]">
      <div className="relative min-h-0 flex-1">
        <motion.img
          src="/img/para-mosaico.webp" alt="" aria-hidden width={900} height={874}
          className="absolute inset-0 size-full object-contain opacity-50 blur-2xl"
          initial={reduzir ? false : { opacity: 0 }}
          animate={{ opacity: 0.5 }}
          transition={{ duration: 1.6, ease: curva }}
        />
        {m && (
          <svg viewBox={`0 0 ${m.largura} ${m.altura}`} preserveAspectRatio="xMidYMid meet" className="absolute inset-0 size-full" role="img" aria-label="Mapa dos 144 municípios do Pará">
            <defs>
              <linearGradient id="luz" x1="0" x2="1">
                <stop offset="0" stopColor="#ffffff" stopOpacity="0" />
                <stop offset="0.5" stopColor="#ffffff" stopOpacity="0.55" />
                <stop offset="1" stopColor="#ffffff" stopOpacity="0" />
              </linearGradient>
              <clipPath id="estado">{Object.values(m.municipios).map((d, i) => <path key={i} d={d} />)}</clipPath>
            </defs>
            {Object.entries(m.municipios).map(([cod, d]) => {
              const x = Number(d.slice(1, d.search(/[ ,]/))) || 0
              return (
                <motion.path
                  key={cod} d={d} fill={TONS[hash(cod) % TONS.length]} stroke="#ffffff" strokeWidth={1.2} vectorEffect="non-scaling-stroke"
                  initial={reduzir ? false : { opacity: 0 }}
                  animate={{ opacity: 1 }}
                  transition={{ duration: 0.5, ease: curva, delay: 0.2 + (x / m.largura) * 1.4 }}
                />
              )
            })}
            {!reduzir && (
              <g clipPath="url(#estado)">
                <motion.rect
                  y="0" height={m.altura} width={m.largura * 0.35} fill="url(#luz)"
                  initial={{ x: -m.largura * 0.4 }} animate={{ x: m.largura * 1.05 }}
                  transition={{ duration: 2.4, ease: [0.45, 0, 0.2, 1], delay: 1.8 }}
                />
              </g>
            )}
          </svg>
        )}
      </div>
      <div className="mt-3 flex items-end justify-between gap-6">
        <p className="max-w-md text-[clamp(1.25rem,0.8rem+1vw,1.75rem)] leading-[1.15] font-semibold tracking-[-0.02em] text-balance text-[#1d1d1f]">
          Os 144 municípios do Pará, cada rede com as suas escolas.
        </p>
        <p className="shrink-0 text-xs text-[#6e6e73]">Malha municipal · IBGE</p>
      </div>
    </div>
  )
}
