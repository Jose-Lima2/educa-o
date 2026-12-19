import { useQuery } from '@tanstack/react-query'
import { Mail, Phone, UserPlus } from 'lucide-react'
import { useState } from 'react'
import { CabecalhoPagina } from '@/components/carta/cabecalho'
import { Painel, Vazio } from '@/components/carta/painel'
import { PalestranteDialog, type Palestrante } from '@/components/carta/palestrante-dialog'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { podeGerir } from '@/lib/permissoes'
import { useSessao } from '@/lib/sessao'
import { supabase, type Segmento } from '@/lib/supabase'

export default function Palestrantes({ segmento = null }: { segmento?: Segmento | null }) {
  const { claims } = useSessao()
  const [form, setForm] = useState<{ p: Palestrante | null } | null>(null)
  const pode = podeGerir(claims, segmento)
  const lista = useQuery({
    queryKey: ['palestrantes'],
    queryFn: async () => {
      const { data, error } = await supabase.from('palestrantes').select('*').order('nome')
      if (error) throw error
      return data
    },
  })

  return (
    <>
      <CabecalhoPagina
        titulo="Palestrantes"
        descricao="Formadores cadastrados para as formações da rede, com titulação e contato."
        filtros={pode && <Button onClick={() => setForm({ p: null })}><UserPlus /> Cadastrar palestrante</Button>}
      />
      <Painel>
        <div className="pt-5">
          {lista.isLoading ? (
            <Skeleton className="h-32" />
          ) : lista.data?.length ? (
            <ul className="divide-y">
              {lista.data.map((p) => (
                <li key={p.id} className="flex flex-wrap items-start gap-x-6 gap-y-2 py-3.5">
                  <div className="min-w-0 flex-1 basis-64">
                    <p className="font-medium">{p.nome}</p>
                    <p className="text-sm text-muted-foreground">{[p.titulacao, p.instituicao].filter(Boolean).join(' · ') || 'Sem titulação informada'}</p>
                    {p.mini_curriculo && <p className="mt-1 line-clamp-2 max-w-[65ch] text-sm text-muted-foreground">{p.mini_curriculo}</p>}
                  </div>
                  <div className="grid gap-1 text-sm">
                    {p.email && <a href={`mailto:${p.email}`} className="inline-flex items-center gap-1.5 text-primary underline-offset-4 hover:underline"><Mail className="size-3.5" />{p.email}</a>}
                    {p.telefone && <a href={`tel:${p.telefone}`} className="inline-flex items-center gap-1.5 text-primary underline-offset-4 hover:underline"><Phone className="size-3.5" />{p.telefone}</a>}
                  </div>
                  {podeGerir(claims, p.segmento) && <Button variant="outline" size="sm" onClick={() => setForm({ p })}>Editar</Button>}
                </li>
              ))}
            </ul>
          ) : (
            <Vazio titulo="Nenhum palestrante ainda">{pode ? 'Cadastre aqui ou direto ao marcar uma formação no calendário.' : 'A coordenação cadastra os palestrantes das formações.'}</Vazio>
          )}
        </div>
      </Painel>
      {form && <PalestranteDialog key={form.p?.id ?? 'novo'} aberto onFechar={() => setForm(null)} palestrante={form.p} />}
    </>
  )
}
