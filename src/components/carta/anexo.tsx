import { Paperclip } from 'lucide-react'
import { abrirAnexo } from '@/lib/anexos'

// Link para baixar o anexo de um registro
export function LinkAnexo({ caminho, nome }: { caminho: string | null; nome: string | null }) {
  if (!caminho) return null
  return (
    <button type="button" onClick={() => abrirAnexo(caminho, nome).catch(() => window.alert('Não foi possível abrir o anexo.'))}
      className="inline-flex max-w-full items-center gap-1.5 text-sm font-medium text-primary hover:underline">
      <Paperclip className="size-3.5 shrink-0" /> <span className="truncate">{nome ?? 'Anexo'}</span>
    </button>
  )
}
