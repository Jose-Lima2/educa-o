import type { ReactNode } from 'react'
import { useLocation } from 'react-router'
import { AREAS } from '@/nav'

// Cabeçalho da página: rótulo da área em azul, título forte e descrição curta
export function CabecalhoPagina({ titulo, descricao, filtros }: { titulo: string; descricao?: string; filtros?: ReactNode }) {
  const { pathname } = useLocation()
  const area = AREAS.find((a) => pathname.startsWith(a.base) && a.base !== '/dono') ?? AREAS.find((a) => pathname.startsWith(a.base))
  return (
    <div className="mb-7 flex flex-wrap items-end justify-between gap-4">
      <div className="min-w-0">
        <p className="text-[0.6875rem] font-bold tracking-[0.14em] text-primary uppercase">{area?.titulo ?? 'Sua conta'}</p>
        <h1 className="mt-1.5 text-[clamp(1.75rem,1.2rem+1.6vw,2.375rem)] leading-[1.08] font-bold tracking-[-0.025em] text-balance">{titulo}</h1>
        {descricao && <p className="mt-2 max-w-[65ch] text-[0.9375rem] leading-normal font-medium text-muted-foreground">{descricao}</p>}
      </div>
      {filtros && <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto">{filtros}</div>}
    </div>
  )
}
