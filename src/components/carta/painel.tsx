import type { ReactNode } from 'react'
import { cn } from '@/lib/utils'

// Cartão de conteúdo: branco, cantos de 24px, sombra quase imperceptível, título sem fio embaixo
export function Painel({ titulo, descricao, acoes, children, className, id }: {
  id?: string
  titulo?: ReactNode
  descricao?: ReactNode
  acoes?: ReactNode
  children: ReactNode
  className?: string
}) {
  return (
    <section id={id} className={cn('cartao overflow-hidden', className)}>
      {(titulo || acoes) && (
        <header className="flex flex-wrap items-start justify-between gap-3 px-5 pt-5 sm:px-6">
          <div className="min-w-0">
            {titulo && <h2 className="text-[1.0625rem] font-bold tracking-[-0.02em] text-foreground">{titulo}</h2>}
            {descricao && <p className="mt-0.5 text-sm text-muted-foreground">{descricao}</p>}
          </div>
          {acoes}
        </header>
      )}
      <div className="p-5 sm:p-6">{children}</div>
    </section>
  )
}

export function Vazio({ titulo, children }: { titulo: string; children: ReactNode }) {
  return (
    <div className="rounded-2xl bg-muted px-6 py-10 text-center">
      <p className="font-semibold">{titulo}</p>
      <p className="mx-auto mt-1.5 max-w-md text-sm text-muted-foreground">{children}</p>
    </div>
  )
}

// Divisor de seção: rótulo em caixa alta seguido de um fio até a borda
export function Secao({ titulo, className }: { titulo: string; className?: string }) {
  return (
    <h2 className={cn('mt-9 mb-4 flex items-center gap-4 text-[0.6875rem] font-bold tracking-[0.14em] text-muted-foreground uppercase after:h-px after:flex-1 after:bg-border', className)}>
      {titulo}
    </h2>
  )
}
