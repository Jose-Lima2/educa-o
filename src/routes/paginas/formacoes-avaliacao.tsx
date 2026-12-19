import { useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { CabecalhoPagina } from '@/components/carta/cabecalho'
import { Seletor } from '@/components/carta/campo'
import { faixa, fmt, fmtInt } from '@/components/carta/escala'
import { Painel, Vazio } from '@/components/carta/painel'
import { Skeleton } from '@/components/ui/skeleton'
import { media, useMunicipio } from '@/lib/dados'
import { supabase } from '@/lib/supabase'
import { cn } from '@/lib/utils'

type Linha = { id: string; ano: number; formacao: string; modulo: string; respostas: number; notas: Record<string, number>; comentarios: string[] }
const geral = (l: Linha) => media(Object.values(l.notas))
// A fonte mudou de escala ao longo dos anos (0–10 em 2023, 1–5 depois)
const escalaDe = (l: Linha) => (Math.max(0, ...Object.values(l.notas)) > 5 ? 10 : 5)

// Notas dadas pelos participantes, consolidadas por módulo
export default function AvaliacaoFormacoes() {
  const m = useMunicipio().data?.id
  const [ano, setAno] = useState<number>()
  const [id, setId] = useState<string>()
  const q = useQuery({
    queryKey: ['avaliacoes-formacao', m],
    enabled: !!m,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('avaliacoes_formacao').select('id, ano, formacao, modulo, respostas, notas, comentarios').eq('municipio_id', m!).order('formacao').order('modulo')
      if (error) throw error
      return data as Linha[]
    },
  })
  const anos = [...new Set((q.data ?? []).map((l) => l.ano))].sort().reverse()
  const anoSel = ano ?? anos[0]
  const lista = (q.data ?? []).filter((l) => l.ano === anoSel)
  const f = lista.find((l) => l.id === id) ?? lista[0]

  return (
    <>
      <CabecalhoPagina
        titulo="Avaliação das formações"
        descricao="Como os participantes avaliaram cada módulo, critério a critério."
        filtros={anos.length > 0 && (
          <Seletor aria-label="Ano" value={anoSel} onChange={(e) => setAno(+e.target.value)} className="w-28 bg-card">
            {anos.map((a) => <option key={a} value={a}>{a}</option>)}
          </Seletor>
        )}
      />
      {q.isLoading ? <Skeleton className="h-96" /> : !f ? (
        <Vazio titulo="Nenhuma avaliação registrada">As avaliações aparecem aqui depois que os participantes responderem.</Vazio>
      ) : (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.4fr)]">
          <Painel titulo={`Formações de ${anoSel}`}>
            <ul className="space-y-2">
              {lista.map((x) => (
                <li key={x.id}>
                  <button
                    type="button"
                    onClick={() => setId(x.id)}
                    aria-pressed={x.id === f.id}
                    className={cn('w-full rounded-xl border px-3 py-2.5 text-left transition-colors hover:bg-accent/60', x.id === f.id && 'border-primary bg-accent')}
                  >
                    <span className="flex items-baseline justify-between gap-3">
                      <span className="font-medium">{x.formacao}</span>
                      <span className="text-lg font-semibold tabular-nums">{fmt(geral(x))}</span>
                    </span>
                    <span className="text-xs text-muted-foreground">{x.modulo} · {fmtInt(x.respostas)} respostas</span>
                  </button>
                </li>
              ))}
            </ul>
          </Painel>
          <Painel titulo={f.formacao} descricao={`${f.modulo} · ${fmtInt(f.respostas)} respostas · notas de ${escalaDe(f) === 10 ? '0 a 10' : '1 a 5'}`}>
            <ul className="space-y-3">
              {Object.entries(f.notas).map(([c, nota]) => (
                <li key={c} className="grid grid-cols-[7.5rem_1fr_3rem] items-center gap-3 text-sm">
                  <span className="text-muted-foreground">{c}</span>
                  <div className="h-2.5 rounded-full bg-muted">
                    <div className="h-full rounded-full transition-[width] duration-500" style={{ width: `${(nota / escalaDe(f)) * 100}%`, background: faixa((nota / escalaDe(f)) * 100, 90).cor }} />
                  </div>
                  <span className="text-right font-semibold tabular-nums">{fmt(nota)}</span>
                </li>
              ))}
            </ul>
            <h3 className="mt-6 mb-2 text-sm font-semibold">Comentários</h3>
            <ul className="max-h-96 space-y-2 overflow-y-auto">
              {f.comentarios.map((c) => <li key={c} className="rounded-xl bg-muted/60 px-3 py-2 text-sm">{c}</li>)}
              {!f.comentarios.length && <li className="text-sm text-muted-foreground">Nenhum comentário neste módulo.</li>}
            </ul>
          </Painel>
        </div>
      )}
    </>
  )
}
