import { ArrowRight } from 'lucide-react'
import { Link } from 'react-router'
import { TIPOS, useEventos, type Tipo } from '@/components/carta/agenda'
import { BarraNiveis } from '@/components/carta/barra-niveis'
import { CabecalhoPagina } from '@/components/carta/cabecalho'
import { Painel } from '@/components/carta/painel'
import { edicoes, NIVEIS, rotuloEdicao, somar, useResultadosEscola, useResultadosRede, vetor } from '@/lib/dados'
import { BlocoIca } from './ica'

function VerMais({ para, children }: { para: string; children: string }) {
  return (
    <Link to={para} className="inline-flex items-center gap-1 text-sm font-medium text-primary underline-offset-4 hover:underline">
      {children} <ArrowRight className="size-3.5" />
    </Link>
  )
}

const hoje = new Date()
const daqui90 = new Date(hoje.getTime() + 90 * 864e5)

export default function VisaoAnosIniciais() {
  const sea = useResultadosEscola('SEA', { ano: 2, componente: 'escrita' })
  const ultSea = edicoes(sea.data).at(-1)
  const escrita = somar((sea.data ?? []).filter((x) => x.edicao === ultSea).map((x) => vetor(x.distribuicao_niveis, NIVEIS.escrita)), 4)
  const flu = useResultadosRede('FLUENCIA')
  const ultFlu = flu.data?.at(-1)
  const eventos = useEventos(hoje, daqui90, 'anos_iniciais', false)

  return (
    <>
      <CabecalhoPagina titulo="Anos iniciais · visão geral" descricao="Alfabetização no 1º e 2º ano e desempenho do 1º ao 5º ano, escola a escola." />
      <BlocoIca limiteRanking={6} />
      <div className="mt-5 grid grid-cols-1 gap-5 lg:grid-cols-3">
        <Painel titulo="Escrita · 2º ano" descricao={ultSea ? `Sondagem de ${rotuloEdicao(ultSea)}` : 'Sem sondagem'} acoes={<VerMais para="/anos-iniciais/alfabetizacao/sondagem">Sondagem</VerMais>}>
          {ultSea && <BarraNiveis niveis={NIVEIS.escrita} valores={escrita} />}
        </Painel>
        <Painel titulo="Fluência leitora · 2º ano" descricao={ultFlu ? rotuloEdicao(ultFlu.edicao) : 'Sem avaliação'} acoes={<VerMais para="/anos-iniciais/alfabetizacao/fluencia">Fluência</VerMais>}>
          {ultFlu && <BarraNiveis niveis={NIVEIS.fluencia} valores={vetor(ultFlu.distribuicao_niveis, NIVEIS.fluencia)} />}
        </Painel>
        <Painel titulo="Próximos compromissos" acoes={<VerMais para="/anos-iniciais/agenda">Agenda</VerMais>}>
          <ul className="divide-y">
            {(eventos.data ?? []).slice(0, 4).map((e) => {
              const d = new Date(e.inicio)
              return (
                <li key={e.id} className="flex items-center gap-3 py-2.5">
                  <div className="w-10 text-center">
                    <p className="text-lg font-semibold leading-none tabular-nums">{d.getDate()}</p>
                    <p className="text-[11px] uppercase text-muted-foreground">{d.toLocaleDateString('pt-BR', { month: 'short' }).replace('.', '')}</p>
                  </div>
                  <span className="h-8 w-1 rounded-full" style={{ background: TIPOS[e.tipo as Tipo].cor }} aria-hidden />
                  <p className="min-w-0 flex-1 truncate text-sm font-medium">{e.titulo}</p>
                </li>
              )
            })}
            {!eventos.isLoading && !eventos.data?.length && <li className="py-2 text-sm text-muted-foreground">Nada marcado para os próximos 90 dias.</li>}
          </ul>
        </Painel>
      </div>
    </>
  )
}
