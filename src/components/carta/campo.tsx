import type { ReactNode } from 'react'
import { cn } from '@/lib/utils'

// Rótulo + controle + dica, com o mesmo ritmo em todos os formulários.
export function Campo({ rotulo, dica, children, className }: { rotulo: string; dica?: string; children: ReactNode; className?: string }) {
  return (
    <label className={cn('grid gap-1.5 text-sm font-medium', className)}>
      {rotulo}
      {children}
      {dica && <span className="text-xs font-normal text-muted-foreground">{dica}</span>}
    </label>
  )
}

// Select nativo com o visual dos inputs (bom no celular e no envio de formulário)
export function Seletor({ className, ...props }: React.ComponentProps<'select'>) {
  return (
    <select
      className={cn(
        'h-10 w-full appearance-none rounded-xl border border-input bg-card bg-[url("data:image/svg+xml,%3Csvg xmlns=%27http://www.w3.org/2000/svg%27 width=%2716%27 height=%2716%27 fill=%27none%27 stroke=%27%236e6e73%27 stroke-width=%272%27 stroke-linecap=%27round%27 stroke-linejoin=%27round%27%3E%3Cpath d=%27m4 6 4 4 4-4%27/%3E%3C/svg%3E")] bg-[length:16px] bg-[right_0.875rem_center] bg-no-repeat pr-10 pl-3.5 text-sm outline-none transition-[color,box-shadow,border-color] focus-visible:border-primary focus-visible:ring-4 focus-visible:ring-primary/15 disabled:opacity-50',
        className,
      )}
      {...props}
    />
  )
}

export function ErroForm({ children }: { children: ReactNode }) {
  if (!children) return null
  return <p role="alert" className="rounded-xl bg-destructive/8 px-3.5 py-2.5 text-sm text-destructive">{children}</p>
}
