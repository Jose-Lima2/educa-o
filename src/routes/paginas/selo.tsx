import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Medal } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { fmt } from '@/components/carta/escala'
import { useIca } from './ica'
import { OrientacoesSelo } from '@/components/carta/selo-orientacoes'
import { CabecalhoPagina } from '@/components/carta/cabecalho'
import { Campo, ErroForm, Seletor } from '@/components/carta/campo'
import { Painel, Vazio } from '@/components/carta/painel'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Skeleton } from '@/components/ui/skeleton'
import { useMunicipio } from '@/lib/dados'
import { mensagemErro } from '@/lib/erros'
import { podeGerir } from '@/lib/permissoes'
import { useSessao } from '@/lib/sessao'
import { supabase } from '@/lib/supabase'
import { cn } from '@/lib/utils'

const NIVEIS = ['bronze', 'prata', 'ouro'] as const
const NOME = { nenhum: 'Sem selo', bronze: 'Bronze', prata: 'Prata', ouro: 'Ouro' } as const
const COR = { bronze: 'oklch(0.6 0.1 50)', prata: 'oklch(0.7 0.01 240)', ouro: 'oklch(0.78 0.14 85)' }
type Nivel = keyof typeof NOME

export default function Selo() {
  const { claims } = useSessao()
  const m = useMunicipio().data?.id
  const qc = useQueryClient()
  const ica = useIca()
  const [erro, setErro] = useState<string | null>(null)
  const selos = useQuery({
    queryKey: ['selo', m],
    enabled: !!m,
    queryFn: async () => {
      const { data, error } = await supabase.from('selo_cnca').select('ano, nivel').eq('municipio_id', m!).order('ano')
      if (error) throw error
      return data as { ano: number; nivel: Nivel }[]
    },
  })
  const atual = selos.data?.at(-1)
  const indice = atual ? NIVEIS.indexOf(atual.nivel as (typeof NIVEIS)[number]) : -1

  async function registrar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const f = new FormData(e.currentTarget)
    const r = await supabase.from('selo_cnca').upsert({ municipio_id: m!, ano: Number(f.get('ano')), nivel: String(f.get('nivel')) as Nivel }, { onConflict: 'municipio_id,ano' })
    if (r.error) return setErro(mensagemErro(r.error))
    setErro(null)
    await qc.invalidateQueries({ queryKey: ['selo'] })
  }

  const serie = new Map(ica.serie.map((x) => [x.ano, x]))
  const melhor = Math.max(-1, ...(selos.data ?? []).map((x) => NIVEIS.indexOf(x.nivel as (typeof NIVEIS)[number])))
  const cor = atual && atual.nivel !== 'nenhum' ? COR[atual.nivel] : 'oklch(0.75 0.01 240)'

  return (
    <>
      <CabecalhoPagina titulo="Selo Compromisso Nacional Criança Alfabetizada" descricao="Selo conquistado pelo município em cada edição do Compromisso, ao lado do ICA daquele ano." />
      {selos.isLoading ? <Skeleton className="h-64 rounded-[24px]" /> : (
        <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)]">
          {/* Destaque do selo atual */}
          <section className="cartao overflow-hidden">
            {atual ? (
              <>
                <div className="flex items-center gap-5 p-6" style={{ background: `color-mix(in srgb, ${cor} 14%, white)` }}>
                  <span className="grid size-20 shrink-0 place-items-center rounded-full bg-white shadow-[0_4px_16px_-6px_rgb(0_0_0/0.25)] ring-4" style={{ color: cor, ['--tw-ring-color' as string]: cor }}>
                    <Medal className="size-9" />
                  </span>
                  <div>
                    <p className="text-[0.6875rem] font-bold tracking-[0.12em] text-muted-foreground uppercase">Edição {atual.ano}</p>
                    <p className="text-[2rem] leading-tight font-bold tracking-[-0.02em]">{atual.nivel === 'nenhum' ? 'Sem selo' : `Selo ${NOME[atual.nivel]}`}</p>
                    {serie.get(atual.ano)?.resultado !== undefined && <p className="text-sm text-muted-foreground">ICA {atual.ano}: <b className="text-foreground">{fmt(serie.get(atual.ano)!.resultado!)}%</b>{serie.get(atual.ano)?.meta !== undefined && ` · meta ${fmt(serie.get(atual.ano)!.meta!)}%`}</p>}
                  </div>
                </div>
                <ol className="grid grid-cols-3 gap-2 p-5">
                  {NIVEIS.map((n, i) => (
                    <li key={n} className={cn('rounded-2xl px-3 py-3 text-center', i === indice ? 'bg-muted' : '')}>
                      <span className={cn('mx-auto mb-1.5 block h-1.5 rounded-full', i > indice && 'opacity-25')} style={{ background: COR[n] }} />
                      <span className={cn('text-sm font-semibold', i > indice && 'text-muted-foreground')}>{NOME[n]}</span>
                      {i === indice && <span className="block text-xs text-muted-foreground">nível atual</span>}
                      {i === indice + 1 && <span className="block text-xs text-muted-foreground">próximo nível</span>}
                    </li>
                  ))}
                </ol>
                {melhor > indice && <p className="border-t px-6 py-3 text-sm text-muted-foreground">A rede já conquistou o selo <b className="text-foreground">{NOME[NIVEIS[melhor]!]}</b> numa edição anterior.</p>}
              </>
            ) : <div className="p-6"><Vazio titulo="Nenhum selo registrado">Registre o resultado da edição no histórico.</Vazio></div>}
          </section>

          <Painel titulo="Histórico" descricao="Selo de cada edição e o ICA do mesmo ano">
            <ul className="divide-y">
              {[...(selos.data ?? [])].reverse().map((s) => {
                const x = serie.get(s.ano)
                return (
                  <li key={s.ano} className="flex items-center gap-3 py-3">
                    <span className="w-12 text-sm font-semibold text-muted-foreground tabular-nums">{s.ano}</span>
                    <span className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold" style={{ background: s.nivel === 'nenhum' ? 'var(--muted)' : `color-mix(in srgb, ${COR[s.nivel]} 20%, white)` }}>
                      <span className="size-2 rounded-full" style={{ background: s.nivel === 'nenhum' ? 'var(--muted-foreground)' : COR[s.nivel] }} />{NOME[s.nivel]}
                    </span>
                    <span className="ml-auto text-right text-sm tabular-nums">
                      {x?.resultado !== undefined ? <>ICA <b>{fmt(x.resultado)}%</b>{x.meta !== undefined && <span className="text-muted-foreground"> / meta {fmt(x.meta)}%</span>}</> : <span className="text-muted-foreground">sem ICA</span>}
                    </span>
                  </li>
                )
              })}
            </ul>
            {podeGerir(claims, null) && (
              <form onSubmit={registrar} className="mt-4 grid grid-cols-[6rem_1fr] items-end gap-2 border-t pt-4 sm:grid-cols-[6rem_1fr_auto]">
                <Campo rotulo="Ano"><Input name="ano" type="number" required min={2023} max={2035} defaultValue={new Date().getFullYear()} /></Campo>
                <Campo rotulo="Nível">
                  <Seletor name="nivel" defaultValue="ouro">{Object.entries(NOME).map(([v, n]) => <option key={v} value={v}>{n}</option>)}</Seletor>
                </Campo>
                <Button type="submit" className="col-span-2 sm:col-span-1">Registrar edição</Button>
                <div className="col-span-full"><ErroForm>{erro}</ErroForm></div>
              </form>
            )}
          </Painel>
        </div>
      )}
      <OrientacoesSelo />
    </>
  )
}
