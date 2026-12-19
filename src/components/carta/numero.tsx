import { animate, useReducedMotion } from 'motion/react'
import { useEffect, useRef } from 'react'
import { fmt } from './escala'

// Número que "assenta" no valor final (contagem curta, ease-out exponencial).
export function Numero({ valor, casas = 1, sufixo = '' }: { valor: number; casas?: number; sufixo?: string }) {
  const ref = useRef<HTMLSpanElement>(null)
  const reduzir = useReducedMotion()
  useEffect(() => {
    const el = ref.current
    if (!el) return
    if (reduzir) {
      el.textContent = fmt(valor, casas) + sufixo
      return
    }
    const c = animate(0, valor, {
      duration: 0.7,
      ease: [0.16, 1, 0.3, 1],
      onUpdate: (v) => (el.textContent = fmt(v, casas) + sufixo),
    })
    // Ao sair (ou no StrictMode), garante o valor final na tela
    return () => {
      c.stop()
      el.textContent = fmt(valor, casas) + sufixo
    }
  }, [valor, casas, sufixo, reduzir])
  return <span ref={ref} className="tabular-nums">{fmt(valor, casas) + sufixo}</span>
}
