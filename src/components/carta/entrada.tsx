import { motion, useReducedMotion } from 'motion/react'
import type { ReactNode } from 'react'

// Entrada curta de um bloco: sobe 14px e aparece, na curva da página. Sem movimento quando reduzido.
export function Entrada({ ordem = 0, className, children }: { ordem?: number; className?: string; children: ReactNode }) {
  const reduzir = useReducedMotion()
  return (
    <motion.div
      className={className}
      initial={reduzir ? false : { opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1], delay: ordem * 0.07 }}
    >
      {children}
    </motion.div>
  )
}
