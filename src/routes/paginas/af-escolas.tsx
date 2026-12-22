import { ArrowRight } from 'lucide-react'
import { Link } from 'react-router'
import { CabecalhoPagina } from '@/components/carta/cabecalho'
import { fmt, fmtInt } from '@/components/carta/escala'
import { Vazio } from '@/components/carta/painel'
import { Skeleton } from '@/components/ui/skeleton'
import { chaveEdicao, edicoesAf, faixaAf, mapaHabilidades, useEscolasAf, useFichas, useHabilidades } from '@/lib/anos-finais'
import { useResultadosEscola } from '@/lib/dados'

// Uma página por escola do 6º ao 9º: aqui a lista, com o essencial de cada uma
export default function EscolasAnosFinais() {
  const escolas = useEscolasAf()
  const fichas = useFichas()
  const hab = useHabilidades()
  const ideb = useResultadosEscola('IDEB', { ano: 9 })
  const ficha = new Map((fichas.data ?? []).map((f) => [f.escola_id, f]))
  const ultima = edicoesAf(hab.data ?? []).at(-1)
  const daUltima = (hab.data ?? []).filter((r) => ultima && chaveEdicao(r) === ultima.chave)
  const ultimoIdeb = (id: string) => (ideb.data ?? []).filter((r) => r.escola.id === id && r.valor !== null).at(-1)

  return (
    <>
      <CabecalhoPagina titulo="Escolas" descricao="Acompanhamento pedagógico individual das escolas do 6º ao 9º ano." />
      {escolas.isLoading ? <Skeleton className="h-64" /> : !escolas.data?.length ? (
        <Vazio titulo="Nenhuma escola do 6º ao 9º">Marque em Escolas e acessos quais escolas atendem os anos finais.</Vazio>
      ) : (
        <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {escolas.data.map((e) => {
            const f = ficha.get(e.id)
            const m = mapaHabilidades(daUltima.filter((r) => r.escola_id === e.id))
            const media = m.length ? m.reduce((a, h) => a + h.percentual, 0) / m.length : undefined
            const id = ultimoIdeb(e.id)
            return (
              <li key={e.id}>
                <Link to={`/anos-finais/escolas/${e.id}`} className="cartao group flex h-full flex-col p-5 transition-shadow hover:shadow-md">
                  <p className="font-semibold leading-snug">{e.nome}</p>
                  <p className="mt-0.5 text-xs text-muted-foreground">{f?.diretor ? `Direção: ${f.diretor}` : 'Ficha da escola não preenchida'}</p>
                  <dl className="mt-4 grid grid-cols-3 gap-2 text-sm">
                    <div><dt className="text-xs text-muted-foreground">Alunos</dt><dd className="font-semibold tabular-nums">{f?.alunos != null ? fmtInt(f.alunos) : '—'}</dd></div>
                    <div><dt className="text-xs text-muted-foreground">IDEB 9º</dt><dd className="font-semibold tabular-nums">{id ? `${fmt(Number(id.valor))}` : '—'}</dd></div>
                    <div>
                      <dt className="text-xs text-muted-foreground">Acerto</dt>
                      <dd className="flex items-center gap-1.5 font-semibold tabular-nums">
                        {media !== undefined && <span className="size-2 rounded-full" style={{ background: faixaAf(media).cor }} aria-hidden />}
                        {media !== undefined ? `${fmt(media, 0)}%` : '—'}
                      </dd>
                    </div>
                  </dl>
                  <span className="mt-auto inline-flex items-center gap-1 pt-4 text-sm font-medium text-primary">Abrir acompanhamento <ArrowRight className="size-3.5 transition-transform group-hover:translate-x-0.5" /></span>
                </Link>
              </li>
            )
          })}
        </ul>
      )}
    </>
  )
}
