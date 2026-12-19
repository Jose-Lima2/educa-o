import { useQuery } from '@tanstack/react-query'
import { Skeleton } from '@/components/ui/skeleton'
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/components/ui/sheet'
import { NIVEIS, rotuloEdicao, vetor, type Escola } from '@/lib/dados'
import { supabase } from '@/lib/supabase'
import { BarraNiveis } from './barra-niveis'
import { fmt } from './escala'

type Linha = { edicao: string; componente: string; ano_escolar: number; valor: number | null; media_proficiencia: number | null; distribuicao_niveis: unknown; avaliacao: { sigla: string } }

// A linha mais recente de uma avaliação/componente/ano
const ultima = (l: Linha[], sigla: string, comp: string, ano: number) =>
  l.filter((r) => r.avaliacao.sigla === sigla && r.componente === comp && r.ano_escolar === ano).sort((a, b) => a.edicao.localeCompare(b.edicao)).at(-1)

// Drill da escola: abre pela lateral a partir do mapa ou do ranking, com os resultados reais da escola.
export function EscolaDetalhe({ escola, onFechar }: { escola: Escola | null; onFechar: () => void }) {
  const r = useQuery({
    queryKey: ['escola-detalhe', escola?.id],
    enabled: !!escola,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('resultados_escola')
        .select('edicao, componente, ano_escolar, valor, media_proficiencia, distribuicao_niveis, avaliacao:avaliacoes!inner(sigla)')
        .eq('escola_id', escola!.id)
      if (error) throw error
      return data as Linha[]
    },
  })
  const l = r.data ?? []
  const escrita = ultima(l, 'SEA', 'escrita', 2)
  const fluencia = ultima(l, 'FLUENCIA', 'leitura', 2)
  const sispae = ultima(l, 'SISPAE', 'lp_escrita_leitura', 2)
  const ideb = l.filter((x) => x.avaliacao.sigla === 'IDEB' && x.ano_escolar === 5).sort((a, b) => a.edicao.localeCompare(b.edicao))

  return (
    <Sheet open={!!escola} onOpenChange={(a) => !a && onFechar()}>
      <SheetContent className="w-full overflow-y-auto data-[side=right]:w-full data-[side=right]:sm:max-w-xl">
        {escola && (
          <>
            <SheetHeader>
              <SheetTitle className="text-xl">{escola.nome}</SheetTitle>
              <SheetDescription>INEP {escola.codigo_inep ?? '—'}{escola.localizacao ? ` · ${escola.localizacao}` : ''}</SheetDescription>
            </SheetHeader>
            <div className="space-y-8 px-4 pb-8">
              {r.isLoading ? <Skeleton className="h-48" /> : (
                <>
                  {sispae && (
                    <dl className="grid grid-cols-2 gap-4">
                      <div>
                        <dt className="text-sm text-muted-foreground">SisPAE {sispae.edicao} · 2º ano LP</dt>
                        <dd className="text-3xl font-semibold tabular-nums">{fmt(sispae.valor ?? 0)}%</dd>
                        <p className="text-xs text-muted-foreground">no padrão adequado ou avançado</p>
                      </div>
                      <div>
                        <dt className="text-sm text-muted-foreground">Proficiência média</dt>
                        <dd className="text-3xl font-semibold tabular-nums">{fmt(sispae.media_proficiencia ?? 0)}</dd>
                      </div>
                    </dl>
                  )}
                  {escrita && <BarraNiveis rotulo={`Escrita · 2º ano · sondagem de ${rotuloEdicao(escrita.edicao)}`} niveis={NIVEIS.escrita} valores={vetor(escrita.distribuicao_niveis as Record<string, number>, NIVEIS.escrita)} />}
                  {fluencia && <BarraNiveis rotulo={`Fluência leitora · 2º ano · ${rotuloEdicao(fluencia.edicao)}`} niveis={NIVEIS.fluencia} valores={vetor(fluencia.distribuicao_niveis as Record<string, number>, NIVEIS.fluencia)} />}
                  {ideb.length > 0 && (
                    <div>
                      <p className="mb-2 text-sm font-medium">IDEB · anos iniciais</p>
                      <ol className="flex flex-wrap gap-x-5 gap-y-2 text-sm">
                        {ideb.map((x) => <li key={x.edicao}><span className="text-muted-foreground">{x.edicao}</span> <span className="font-semibold tabular-nums">{fmt(x.valor ?? 0)}</span></li>)}
                      </ol>
                    </div>
                  )}
                  {!sispae && !escrita && !fluencia && !ideb.length && <p className="text-sm text-muted-foreground">Nenhum resultado importado para esta escola ainda.</p>}
                </>
              )}
            </div>
          </>
        )}
      </SheetContent>
    </Sheet>
  )
}
