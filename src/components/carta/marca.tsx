import { cn } from '@/lib/utils'

// Marca: uma rede de escolas em 3×3 ladrilhos, preenchida aos poucos (a alfabetização avançando).
export function Marca({ className }: { className?: string }) {
  const cheios = [0, 1, 3, 4, 6]
  return (
    <svg viewBox="0 0 24 24" aria-hidden className={cn('size-6', className)}>
      {Array.from({ length: 9 }, (_, i) => (
        <rect key={i} x={(i % 3) * 8} y={Math.floor(i / 3) * 8} width="6.5" height="6.5" rx="1.4"
          fill="currentColor" opacity={cheios.includes(i) ? 1 : 0.32} />
      ))}
    </svg>
  )
}
