import { useState } from 'react'
import { BarraNiveis } from '@/components/carta/barra-niveis'
import { CabecalhoPagina } from '@/components/carta/cabecalho'
import { Seletor } from '@/components/carta/campo'
import { EscolaDetalhe } from '@/components/carta/escola-detalhe'
import { fmt, fmtInt } from '@/components/carta/escala'
import { MapaDaRede } from '@/components/carta/mapa-da-rede'
import { Numero } from '@/components/carta/numero'
import { Painel, Vazio } from '@/components/carta/painel'
import { RankingEscolas } from '@/components/carta/ranking'
import { Skeleton } from '@/components/ui/skeleton'
import { edicoes, NIVEIS, rotuloEdicao, somar, useResultadosEscola, useResultadosRede, vetor, type Escola, type Ponto } from '@/lib/dados'

export default function Fluencia() {
  const [escolhida, setEdicao] = useState<string>()
  const [sel, setSel] = useState<Escola | null>(null)
  const esc = useResultadosEscola('FLUENCIA', { ano: 2 })
  const rede = useResultadosRede('FLUENCIA')
  const lista = edicoes(esc.data)
  const edicao = escolhida && lista.includes(escolhida) ? escolhida : lista.at(-1)
  const daEdicao = (esc.data ?? []).filter((x) => x.edicao === edicao)
  const oficial = rede.data?.find((x) => x.edicao === edicao)
  const niveis = oficial ? vetor(oficial.distribuicao_niveis, NIVEIS.fluencia) : somar(daEdicao.map((x) => vetor(x.distribuicao_niveis, NIVEIS.fluencia)), 6)
  const total = niveis.reduce((a, b) => a + b, 0) || 1
  const leitores = ((niveis[4]! + niveis[5]!) / total) * 100
  // Comparação com a edição anterior da rede
  const prev = rede.data?.[(rede.data?.findIndex((x) => x.edicao === edicao) ?? 0) - 1]
  const pv = prev ? vetor(prev.distribuicao_niveis, NIVEIS.fluencia) : undefined
  const leitoresAntes = pv ? ((pv[4]! + pv[5]!) / (pv.reduce((a, b) => a + b, 0) || 1)) * 100 : undefined
  const pontos: Ponto[] = daEdicao.filter((x) => x.valor !== null).map((x) => ({ ...x.escola, valor: Number(x.valor) }))

  return (
    <>
      <CabecalhoPagina
        titulo="Fluência leitora · 2º ano"
        descricao="Avaliação de fluência: do pré-leitor ao leitor fluente, por escola."
        filtros={
          <Seletor aria-label="Edição" value={edicao ?? ''} onChange={(e) => setEdicao(e.target.value)} className="w-44 bg-card">
            {[...lista].reverse().map((e) => <option key={e} value={e}>{rotuloEdicao(e)}</option>)}
          </Seletor>
        }
      />
      {esc.isLoading ? <Skeleton className="h-96" /> : !edicao ? (
        <Vazio titulo="Nenhuma avaliação de fluência registrada">Os resultados aparecem aqui após a importação ou o lançamento pelas escolas.</Vazio>
      ) : (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1.6fr)]">
          <Painel titulo="Participação" descricao={rotuloEdicao(edicao)}>
            <dl className="grid grid-cols-2 gap-x-6 gap-y-5">
              <div><dt className="text-sm text-muted-foreground">Avaliados</dt><dd className="text-2xl font-semibold tabular-nums">{fmtInt(total)}</dd></div>
              <div><dt className="text-sm text-muted-foreground">Participação</dt><dd className="text-2xl font-semibold">{oficial?.percentual_avaliados != null ? <Numero valor={Number(oficial.percentual_avaliados)} sufixo="%" /> : '—'}</dd></div>
              <div className="col-span-2"><dt className="text-sm text-muted-foreground">Leitores iniciantes + fluentes</dt><dd className="text-4xl font-semibold tracking-tight"><Numero valor={leitores} sufixo="%" /></dd>
                {leitoresAntes !== undefined && <p className={`mt-1 text-sm font-medium ${leitores >= leitoresAntes ? 'text-[#248a57]' : 'text-[color-mix(in_srgb,var(--h-2),black_25%)]'}`}>{leitores >= leitoresAntes ? '▲' : '▼'} {fmt(Math.abs(leitores - leitoresAntes))} pts vs. {rotuloEdicao(prev!.edicao)}</p>}
              </div>
            </dl>
          </Painel>
          <Painel titulo="Níveis de fluência da rede">
            <BarraNiveis niveis={NIVEIS.fluencia} valores={niveis} />
          </Painel>
          <Painel className="lg:col-span-2" titulo="Leitores iniciantes + fluentes por escola" descricao={`Cor pela distância até a média da rede (${fmt(leitores)}%).`}>
            <div className="grid grid-cols-1 gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)]">
              <MapaDaRede pontos={pontos} meta={leitores} onSelecionar={setSel} />
              <RankingEscolas pontos={pontos} meta={leitores} rotuloMeta="Até a média" limite={10} onSelecionar={setSel} />
            </div>
          </Painel>
        </div>
      )}
      <EscolaDetalhe escola={sel} onFechar={() => setSel(null)} />
    </>
  )
}
