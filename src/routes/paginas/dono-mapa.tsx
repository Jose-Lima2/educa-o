import { Search } from 'lucide-react'
import { useState } from 'react'
import { CabecalhoPagina } from '@/components/carta/cabecalho'
import { fmtInt } from '@/components/carta/escala'
import { MapaPara, type ModoMapa } from '@/components/carta/mapa-para'
import { MunicipioFicha } from '@/components/carta/municipio-ficha'
import { Seletor } from '@/components/carta/campo'
import { Painel } from '@/components/carta/painel'
import { Input } from '@/components/ui/input'
import { Skeleton } from '@/components/ui/skeleton'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { usePara } from '@/lib/dono'
import { ETAPA, useFunil } from '@/lib/funil'
import { PanoramaVazio } from './dono'

export default function MapaDoPara() {
  const { carregando, municipios } = usePara()
  const funil = useFunil()
  const [modo, setModo] = useState<ModoMapa>('situacao')
  // ?m=<IBGE> abre o mapa já com a ficha do município (vindo da Visão geral)
  const [sel, setSel] = useState<string | null>(() => new URLSearchParams(location.search).get('m'))
  const [dre, setDre] = useState('')
  const [busca, setBusca] = useState('')
  const atual = municipios.find((m) => m.codigo_ibge === sel) ?? null
  const etapas = new Map((funil.data ?? []).map((p) => [p.codigo_ibge, p.etapa]))
  const dres = [...new Set(municipios.map((m) => m.dre).filter(Boolean) as string[])].sort()
  const daDre = dre ? municipios.filter((m) => m.dre === dre) : municipios
  const realce = dre ? new Set(daDre.map((m) => m.codigo_ibge)) : null
  // Maiores redes que ainda não são clientes (na DRE escolhida, se houver)
  const oportunidades = daDre.filter((m) => !m.cliente).sort((a, b) => (b.matriculas ?? 0) - (a.matriculas ?? 0)).slice(0, 10)
  // Resumo da DRE escolhida
  const comIca = daDre.filter((m) => m.icaAtual !== undefined && m.metaAtual !== undefined)

  // Busca: ao escolher um nome da lista, abre a ficha
  function buscar(v: string) {
    setBusca(v)
    const m = municipios.find((x) => x.nome.toLocaleLowerCase('pt-BR') === v.trim().toLocaleLowerCase('pt-BR'))
    if (m) { setSel(m.codigo_ibge); setBusca('') }
  }

  return (
    <>
      <CabecalhoPagina
        titulo="Mapa do Pará"
        descricao="Os 144 municípios do estado: clientes, negociações em andamento e como cada rede está no ICA."
        filtros={
          <Tabs value={modo} onValueChange={(v) => setModo(v as ModoMapa)}>
            <TabsList>
              <TabsTrigger value="situacao">Clientes</TabsTrigger>
              <TabsTrigger value="funil">Funil</TabsTrigger>
              <TabsTrigger value="ica">ICA × meta</TabsTrigger>
            </TabsList>
          </Tabs>
        }
      />
      {carregando ? <Skeleton className="h-[36rem] rounded-[24px]" /> : !municipios.length ? <PanoramaVazio /> : (
        <>
          <div className="mb-4 flex flex-wrap items-center gap-2">
            <label className="relative block w-full sm:w-72">
              <Search className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input list="municipios-pa" value={busca} onChange={(e) => buscar(e.target.value)} placeholder="Buscar município e abrir a ficha" className="pl-10" aria-label="Buscar município" />
              <datalist id="municipios-pa">{municipios.map((m) => <option key={m.codigo_ibge} value={m.nome} />)}</datalist>
            </label>
            <Seletor aria-label="Filtrar por DRE" value={dre} onChange={(e) => setDre(e.target.value)} className="w-full sm:w-60">
              <option value="">Todas as DREs</option>
              {dres.map((d) => <option key={d} value={d}>{d}</option>)}
            </Seletor>
          </div>

          {dre && (
            <dl className="cartao mb-5 grid grid-cols-2 overflow-hidden sm:grid-cols-4 [&>div]:px-5 [&>div]:py-3.5 [&>div:nth-child(odd)]:border-r [&>div:nth-child(-n+2)]:border-b sm:[&>div]:border-b-0 sm:[&>div:not(:last-child)]:border-r">
              <div><dt className="text-[0.6875rem] font-bold tracking-[0.12em] text-muted-foreground uppercase">Municípios</dt><dd className="mt-1 text-xl font-bold tabular-nums">{daDre.length}</dd></div>
              <div><dt className="text-[0.6875rem] font-bold tracking-[0.12em] text-muted-foreground uppercase">Clientes</dt><dd className="mt-1 text-xl font-bold tabular-nums">{daDre.filter((m) => m.cliente).length}</dd></div>
              <div><dt className="text-[0.6875rem] font-bold tracking-[0.12em] text-muted-foreground uppercase">No funil</dt><dd className="mt-1 text-xl font-bold tabular-nums">{daDre.filter((m) => etapas.has(m.codigo_ibge)).length}</dd></div>
              <div><dt className="text-[0.6875rem] font-bold tracking-[0.12em] text-muted-foreground uppercase">Na meta do ICA</dt><dd className="mt-1 text-xl font-bold tabular-nums">{comIca.filter((m) => m.icaAtual! >= m.metaAtual!).length}<span className="text-sm text-muted-foreground">/{comIca.length}</span></dd></div>
            </dl>
          )}

          <div className="grid grid-cols-1 gap-5 xl:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
            <Painel titulo={modo === 'situacao' ? 'Situação comercial' : modo === 'funil' ? 'Negociações em andamento' : 'Último ICA comparado à meta do ano'} descricao="Clique em um município para ver a ficha, importar os dados ou pôr no funil.">
              <MapaPara municipios={municipios} modo={modo} funil={etapas} realce={realce} selecionado={sel} onSelecionar={(m) => setSel(m.codigo_ibge)} />
            </Painel>
            <Painel titulo="Próximas redes" descricao={`Maiores redes que ainda não são clientes${dre ? ` na DRE ${dre}` : ''} (matrículas do 1º e 2º ano)`}>
              <ol className="divide-y">
                {oportunidades.map((m, i) => {
                  const etapa = etapas.get(m.codigo_ibge)
                  return (
                    <li key={m.codigo_ibge}>
                      <button type="button" onClick={() => setSel(m.codigo_ibge)} className="flex w-full items-center gap-3 py-2.5 text-left transition-colors hover:text-primary">
                        <span className="w-5 text-xs text-muted-foreground tabular-nums">{i + 1}</span>
                        <span className="min-w-0 flex-1">
                          <span className="block truncate font-medium">{m.nome}</span>
                          <span className="flex items-center gap-1.5 text-xs text-muted-foreground">
                            {etapa ? <><span className="size-2 rounded-full" style={{ background: ETAPA[etapa].cor }} />{ETAPA[etapa].nome}</> : <>{m.dre ? `DRE ${m.dre} · ` : ''}{fmtInt(m.escolas ?? 0)} escolas</>}
                          </span>
                        </span>
                        <span className="text-sm font-semibold tabular-nums">{fmtInt(m.matriculas ?? 0)}</span>
                      </button>
                    </li>
                  )
                })}
              </ol>
            </Painel>
          </div>
        </>
      )}
      <MunicipioFicha municipio={atual} etapa={atual ? etapas.get(atual.codigo_ibge) : undefined} onFechar={() => setSel(null)} />
    </>
  )
}
