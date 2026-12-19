import { useQuery } from '@tanstack/react-query'
import { Skeleton } from '@/components/ui/skeleton'
import { supabase } from '@/lib/supabase'

const TABELA: Record<string, string> = {
  agenda: 'um evento da agenda', metas: 'uma meta', lancamentos: 'um lançamento de resultado', indicadores: 'um indicador',
  escolas: 'uma escola', membros: 'um acesso', municipios: 'um município', contratos: 'um contrato', palestrantes: 'um palestrante',
  rotinas: 'um bloco de rotina', prospeccoes: 'uma negociação do funil', selo_cnca: 'o selo CNCA', resultados_escola: 'um resultado de escola', avaliacoes_formacao: 'a avaliação de uma formação',
}
const ACAO: Record<string, string> = { INSERT: 'criou', UPDATE: 'alterou', DELETE: 'removeu' }
const COR: Record<string, string> = { INSERT: '#30a46c', UPDATE: 'var(--primary)', DELETE: 'var(--h-2)' }
const hora = (iso: string) => new Date(iso).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })
// "Hoje", "Ontem" ou a data por extenso
function dia(iso: string) {
  const d = new Date(iso), h = new Date()
  const ontem = new Date(h); ontem.setDate(h.getDate() - 1)
  if (d.toDateString() === h.toDateString()) return 'Hoje'
  if (d.toDateString() === ontem.toDateString()) return 'Ontem'
  return d.toLocaleDateString('pt-BR', { weekday: 'long', day: '2-digit', month: 'long' })
}

// O que as pessoas fizeram na plataforma (auditoria). Importações automáticas ficam de fora.
export function ListaAtividade({ limite = 10, municipioId }: { limite?: number; municipioId?: string }) {
  const q = useQuery({
    queryKey: ['atividade', limite, municipioId],
    queryFn: async () => {
      let consulta = supabase.from('audit_log').select('id, ocorrido_em, usuario_id, municipio_id, tabela, operacao').not('usuario_id', 'is', null).order('ocorrido_em', { ascending: false }).limit(limite)
      if (municipioId) consulta = consulta.eq('municipio_id', municipioId)
      const [log, membros, municipios] = await Promise.all([
        consulta,
        supabase.from('membros').select('user_id, nome, email'),
        supabase.from('municipios').select('id, nome'),
      ])
      if (log.error) throw log.error
      const pessoa = new Map((membros.data ?? []).map((m) => [m.user_id, m.nome ?? m.email ?? 'Alguém']))
      const mun = new Map((municipios.data ?? []).map((m) => [m.id, m.nome]))
      return log.data.map((l) => ({ ...l, quem: pessoa.get(l.usuario_id!) ?? 'Alguém', onde: l.municipio_id ? mun.get(l.municipio_id) : undefined }))
    },
  })
  if (q.isLoading) return <Skeleton className="h-40" />
  if (!q.data?.length) return <p className="text-sm text-muted-foreground">Nenhuma ação registrada ainda.</p>
  // Agrupa por dia
  const grupos = new Map<string, typeof q.data>()
  for (const l of q.data) grupos.set(dia(l.ocorrido_em), [...(grupos.get(dia(l.ocorrido_em)) ?? []), l])
  return (
    <div className="grid gap-4">
      {[...grupos].map(([d, itens]) => (
        <section key={d}>
          <h3 className="mb-1 text-[0.6875rem] font-bold tracking-[0.12em] text-muted-foreground uppercase first-letter:uppercase">{d}</h3>
          <ol className="divide-y">
            {itens.map((l) => (
        <li key={l.id} className="flex items-baseline gap-3 py-2.5 text-sm">
          <span className="flex w-14 shrink-0 items-center gap-2 text-xs text-muted-foreground tabular-nums"><span className="size-2 shrink-0 rounded-full" style={{ background: COR[l.operacao] ?? 'var(--muted-foreground)' }} />{hora(l.ocorrido_em)}</span>
          <p className="min-w-0">
            <span className="font-medium">{l.quem}</span> {ACAO[l.operacao] ?? l.operacao.toLowerCase()} {TABELA[l.tabela] ?? l.tabela}
            {l.onde && <span className="text-muted-foreground"> · {l.onde}</span>}
          </p>
        </li>
            ))}
          </ol>
        </section>
      ))}
    </div>
  )
}
