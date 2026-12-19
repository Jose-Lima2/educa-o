import { useQuery } from '@tanstack/react-query'
import { motion, useReducedMotion } from 'motion/react'
import { useState } from 'react'
import { Skeleton } from '@/components/ui/skeleton'
import { faixaIca, SITUACAO, type MunicipioPa } from '@/lib/dono'
import { FAIXAS, fmt } from './escala'
import { ETAPA, ETAPAS, type Etapa } from '@/lib/funil'

export type ModoMapa = 'situacao' | 'ica' | 'funil'
type Malha = { largura: number; altura: number; municipios: Record<string, string> }

const SEM_DADO = 'var(--muted)'
const PROSPECCAO = 'color-mix(in srgb, var(--muted-foreground) 22%, var(--card))'

const CLIENTE = '#30a46c'

// Cor de cada município conforme o modo do mapa
function corDe(m: MunicipioPa, modo: ModoMapa, etapa?: Etapa) {
  if (modo === 'situacao') return m.cliente ? SITUACAO[m.cliente.situacao].cor : PROSPECCAO
  if (modo === 'funil') return m.cliente ? CLIENTE : etapa ? ETAPA[etapa].cor : PROSPECCAO
  return faixaIca(m)?.cor ?? SEM_DADO
}

// Os 144 municípios do Pará (malha do IBGE), coloridos por situação comercial ou pelo ICA × meta.
export function MapaPara({ municipios, modo, selecionado, onSelecionar, compacto, funil, realce }: {
  municipios: MunicipioPa[]
  modo: ModoMapa
  funil?: Map<string, Etapa>
  realce?: Set<string> | null // com filtro, os demais municípios ficam apagados
  selecionado?: string | null
  onSelecionar?: (m: MunicipioPa) => void
  compacto?: boolean
}) {
  const reduzir = useReducedMotion()
  const [foco, setFoco] = useState<MunicipioPa | null>(null)
  // A malha só é baixada quando o mapa aparece
  const malha = useQuery({ queryKey: ['malha-pa'], staleTime: Infinity, queryFn: async () => (await import('@/assets/pa-municipios.json')).default as Malha })
  if (!malha.data) return <Skeleton className="aspect-square w-full" />
  const porIbge = new Map(municipios.map((m) => [m.codigo_ibge, m]))
  const { largura, altura } = malha.data

  return (
    <div className="relative">
      <svg viewBox={`0 0 ${largura} ${altura}`} className="h-auto w-full" role="img" aria-label="Mapa dos municípios do Pará">
        {Object.entries(malha.data.municipios).map(([ibge, d], i) => {
          const m = porIbge.get(ibge)
          const ativo = selecionado === ibge
          return (
            <motion.path
              key={ibge}
              d={d}
              initial={reduzir ? false : { opacity: 0 }}
              animate={{ opacity: realce && !realce.has(ibge) ? 0.18 : 1, fill: m ? corDe(m, modo, funil?.get(ibge)) : SEM_DADO }}
              transition={{ opacity: { duration: 0.4, delay: reduzir ? 0 : (i % 24) * 0.012 }, fill: { duration: 0.35 } }}
              stroke={ativo ? 'var(--foreground)' : m?.cliente ? 'var(--foreground)' : 'var(--card)'}
              strokeWidth={ativo ? 3 : m?.cliente ? 1.6 : 0.8}
              strokeLinejoin="round"
              className={onSelecionar ? 'cursor-pointer outline-none transition-[filter] hover:brightness-110 focus-visible:brightness-110' : undefined}
              tabIndex={onSelecionar && m ? 0 : undefined}
              role={onSelecionar && m ? 'button' : undefined}
              aria-label={m ? `${m.nome}${m.icaAtual !== undefined ? `: ICA ${fmt(m.icaAtual)}%` : ''}${m.cliente ? ', cliente' : ''}` : undefined}
              onMouseEnter={() => m && setFoco(m)}
              onMouseLeave={() => setFoco(null)}
              onFocus={() => m && setFoco(m)}
              onBlur={() => setFoco(null)}
              onClick={() => m && onSelecionar?.(m)}
              onKeyDown={(e) => { if (m && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); onSelecionar?.(m) } }}
            />
          )
        })}
      </svg>

      {/* Ficha flutuante do município sob o cursor */}
      {foco && !compacto && (
        <div className="pointer-events-none absolute top-3 left-3 max-w-60 rounded-xl border bg-card/95 px-3 py-2 text-sm shadow-md backdrop-blur">
          <p className="font-semibold">{foco.nome}</p>
          <p className="text-xs text-muted-foreground">{foco.dre ? `DRE ${foco.dre}` : ''}{foco.cliente ? ` · ${SITUACAO[foco.cliente.situacao].nome}` : funil?.get(foco.codigo_ibge) ? ` · funil: ${ETAPA[funil.get(foco.codigo_ibge)!].nome}` : ' · não é cliente'}</p>
          {foco.icaAtual !== undefined && (
            <p className="mt-1 tabular-nums">ICA {foco.anoIca}: <span className="font-semibold">{fmt(foco.icaAtual)}%</span>{foco.metaAtual !== undefined && <span className="text-muted-foreground"> · meta {fmt(foco.metaAtual)}%</span>}</p>
          )}
        </div>
      )}

      <Legenda modo={modo} municipios={municipios} funil={funil} />
    </div>
  )
}

function Legenda({ modo, municipios, funil }: { modo: ModoMapa; municipios: MunicipioPa[]; funil?: Map<string, Etapa> }) {
  const itens = modo === 'funil'
    ? [
        { cor: CLIENTE, nome: 'Cliente', qtd: municipios.filter((m) => m.cliente).length },
        ...ETAPAS.map((e) => ({ cor: e.cor, nome: e.nome, qtd: municipios.filter((m) => !m.cliente && funil?.get(m.codigo_ibge) === e.id).length })),
        { cor: PROSPECCAO, nome: 'Fora do funil', qtd: municipios.filter((m) => !m.cliente && !funil?.has(m.codigo_ibge)).length },
      ]
    : modo === 'situacao'
    ? [
        ...Object.entries(SITUACAO).map(([k, s]) => ({ cor: s.cor, nome: s.nome, qtd: municipios.filter((m) => m.cliente?.situacao === k).length })),
        { cor: PROSPECCAO, nome: 'Não é cliente', qtd: municipios.filter((m) => !m.cliente).length },
      ]
    : [
        ...FAIXAS.map((f) => ({ cor: f.cor, nome: f.rotulo, qtd: municipios.filter((m) => faixaIca(m) === f).length })),
        { cor: SEM_DADO, nome: 'Sem ICA', qtd: municipios.filter((m) => !faixaIca(m)).length },
      ]
  return (
    <ul className="mt-3 flex flex-wrap gap-x-4 gap-y-1.5 text-xs text-muted-foreground" aria-label="Legenda do mapa">
      {itens.filter((i) => i.qtd).map((i) => (
        <li key={i.nome} className="flex items-center gap-1.5">
          <span className="size-3 rounded-[3px] border border-foreground/10" style={{ background: i.cor }} />
          {i.nome} <span className="tabular-nums text-foreground/70">{i.qtd}</span>
        </li>
      ))}
      <li className="flex items-center gap-1.5"><span className="size-3 rounded-[3px] border-2 border-foreground" /> contorno = cliente</li>
    </ul>
  )
}
