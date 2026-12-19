import { MessageCircle, Search } from 'lucide-react'
import { useState } from 'react'
import { CabecalhoPagina } from '@/components/carta/cabecalho'
import { Seletor } from '@/components/carta/campo'
import { EscolaDetalhe } from '@/components/carta/escola-detalhe'
import { faixa, fmt } from '@/components/carta/escala'
import { Vazio } from '@/components/carta/painel'
import { Input } from '@/components/ui/input'
import { Skeleton } from '@/components/ui/skeleton'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { useContatos, whatsapp } from '@/lib/comunicacao'
import { edicoes, useEscolas, useResultadosEscola, useResultadosRede, type Escola } from '@/lib/dados'
import { cn } from '@/lib/utils'

const normalizar = (s: string) => s.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase()

// Último SisPAE de um ano/componente: valor por escola e o da rede para comparar
function useSispae(ano: number, componente: string) {
  const esc = useResultadosEscola('SISPAE', { ano, componente })
  const rede = useResultadosRede('SISPAE')
  const edicao = edicoes(esc.data).at(-1)
  const porEscola = new Map((esc.data ?? []).filter((x) => x.edicao === edicao && x.valor !== null).map((x) => [x.escola.id, Number(x.valor)]))
  const daRede = (rede.data ?? []).filter((r) => r.ano_escolar === ano && r.componente === componente).at(-1)
  return { carregando: esc.isLoading, edicao, porEscola, rede: daRede ? Number(daRede.valor) : undefined }
}

// Todas as escolas da rede com o retrato rápido de cada uma; o detalhe mostra tudo
export default function Escolas() {
  const [busca, setBusca] = useState('')
  const [local, setLocal] = useState('')
  const [ordem, setOrdem] = useState<'nome' | 'menor' | 'maior'>('nome')
  const [sel, setSel] = useState<Escola | null>(null)
  const escolas = useEscolas()
  const s2 = useSispae(2, 'lp_escrita_leitura')
  const s5 = useSispae(5, 'lp_leitura')
  const diretores = new Map((useContatos().data ?? []).filter((c) => c.papel === 'diretor').map((c) => [c.escola_id, c]))
  const locais = [...new Set((escolas.data ?? []).map((e) => e.localizacao).filter(Boolean) as string[])].sort()

  const valor = (e: Escola) => s2.porEscola.get(e.id) ?? -1
  const lista = (escolas.data ?? [])
    .filter((e) => (!local || e.localizacao === local) && normalizar(`${e.nome} ${e.codigo_inep ?? ''}`).includes(normalizar(busca)))
    .sort((a, b) => (ordem === 'nome' ? a.nome.localeCompare(b.nome, 'pt-BR') : ordem === 'menor' ? valor(a) - valor(b) : valor(b) - valor(a)))
  const abaixo = (escolas.data ?? []).filter((e) => s2.rede !== undefined && (s2.porEscola.get(e.id) ?? Infinity) < s2.rede).length

  return (
    <>
      <CabecalhoPagina
        titulo="Resultados por escola"
        descricao={`${escolas.data?.length ?? 0} escolas na rede${abaixo ? ` · ${abaixo} abaixo da rede no 2º ano (SisPAE ${s2.edicao})` : ''}. Abra uma escola para ver todos os resultados.`}
        filtros={<>
          <label className="relative block w-full sm:w-64">
            <Search className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="Buscar escola ou INEP" className="pl-10" aria-label="Buscar escola" />
          </label>
          {locais.length > 1 && (
            <Seletor aria-label="Localização" value={local} onChange={(e) => setLocal(e.target.value)} className="w-full sm:w-40">
              <option value="">Urbana e rural</option>
              {locais.map((l) => <option key={l} value={l}>{l}</option>)}
            </Seletor>
          )}
          <Tabs value={ordem} onValueChange={(v) => setOrdem(v as typeof ordem)} className="min-w-0 max-w-full">
            <TabsList>
              <TabsTrigger value="nome">A–Z</TabsTrigger>
              <TabsTrigger value="menor">Menor resultado</TabsTrigger>
              <TabsTrigger value="maior">Maior</TabsTrigger>
            </TabsList>
          </Tabs>
        </>}
      />
      {escolas.isLoading || s2.carregando ? <Skeleton className="h-96 rounded-[24px]" /> : lista.length ? (
        <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {lista.map((e) => {
            const d = diretores.get(e.id)
            return (
              <li key={e.id} className="cartao flex flex-col p-5">
                <button type="button" onClick={() => setSel(e)} className="text-left">
                  <span className="block leading-snug font-bold hover:text-primary">{e.nome}</span>
                  <span className="text-xs text-muted-foreground">INEP {e.codigo_inep ?? '—'}{e.localizacao ? ` · ${e.localizacao}` : ''}</span>
                </button>
                <dl className="mt-4 grid grid-cols-2 gap-3">
                  {[{ rot: '2º ano · escrita e leitura', s: s2 }, { rot: '5º ano · leitura', s: s5 }].map(({ rot, s }) => {
                    const v = s.porEscola.get(e.id)
                    const f = v !== undefined && s.rede !== undefined ? faixa(v, s.rede) : null
                    return (
                      <div key={rot} className="rounded-2xl bg-muted px-3 py-2.5">
                        <dt className="text-[0.625rem] font-bold tracking-[0.1em] text-muted-foreground uppercase">{rot}</dt>
                        <dd className="mt-1 flex items-center gap-1.5 text-xl font-bold tabular-nums">
                          {f && <span className="size-2.5 rounded-full" style={{ background: f.cor }} />}
                          {v !== undefined ? `${fmt(v)}%` : '—'}
                        </dd>
                        {v !== undefined && s.rede !== undefined && (
                          <p className={cn('text-[0.6875rem] font-semibold tabular-nums', v >= s.rede ? 'text-[#248a57]' : 'text-[color-mix(in_srgb,var(--h-2),black_25%)]')}>
                            {v >= s.rede ? '+' : ''}{fmt(v - s.rede)} vs. rede
                          </p>
                        )}
                      </div>
                    )
                  })}
                </dl>
                <div className="mt-4 flex items-center gap-2 border-t pt-3 text-sm">
                  <span className="min-w-0 flex-1 truncate text-muted-foreground">{d ? <>Direção: <b className="font-semibold text-foreground">{d.nome ?? d.email}</b></> : 'Sem diretor(a) com acesso'}</span>
                  {d?.telefone && <a href={whatsapp(d.telefone)} target="_blank" rel="noopener noreferrer" aria-label={`WhatsApp da direção de ${e.nome}`} className="grid size-8 shrink-0 place-items-center rounded-full bg-[#e3f5ea] text-[#248a57] hover:bg-[#cdeedb]"><MessageCircle className="size-4" /></a>}
                  <button type="button" onClick={() => setSel(e)} className="shrink-0 font-semibold text-primary">Ver resultados</button>
                </div>
              </li>
            )
          })}
        </ul>
      ) : <Vazio titulo="Nenhuma escola encontrada">Confira a grafia ou busque pelo código INEP.</Vazio>}
      <EscolaDetalhe escola={sel} onFechar={() => setSel(null)} />
    </>
  )
}
