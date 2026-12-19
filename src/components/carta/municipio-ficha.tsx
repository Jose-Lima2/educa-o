import { ArrowRight, DownloadCloud, LayoutDashboard, SquareKanban } from 'lucide-react'
import { useNavigate } from 'react-router'
import { Button } from '@/components/ui/button'
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/components/ui/sheet'
import { escolherMunicipio } from '@/lib/dados'
import { COR_SELO, NOME_SELO, SITUACAO, useImportar, type MunicipioPa } from '@/lib/dono'
import { ErroForm } from './campo'
import { fmt, fmtInt } from './escala'
import { EvolucaoMeta } from './evolucao'
import { ETAPA, type Etapa } from '@/lib/funil'

// Ficha de um município do Pará: dados públicos, situação comercial e ações do dono.
export function MunicipioFicha({ municipio: m, etapa, onFechar }: { municipio: MunicipioPa | null; etapa?: Etapa; onFechar: () => void }) {
  const navigate = useNavigate()
  const importar = useImportar()
  const anos = m ? [...new Set([...Object.keys(m.ica), ...Object.keys(m.metas)])].map(Number).sort() : []

  function abrirPainel(id: string) {
    escolherMunicipio(id)
    navigate('/rede')
  }

  return (
    <Sheet open={!!m} onOpenChange={(a) => { if (!a) { importar.reset(); onFechar() } }}>
      <SheetContent className="w-full overflow-y-auto data-[side=right]:w-full data-[side=right]:sm:max-w-xl">
        {m && (
          <>
            <SheetHeader>
              <SheetTitle className="text-xl">{m.nome} <span className="font-normal text-muted-foreground">· PA</span></SheetTitle>
              <SheetDescription>IBGE {m.codigo_ibge}{m.dre ? ` · DRE ${m.dre}` : ''}{m.regiao ? ` · ${m.regiao}` : ''}</SheetDescription>
            </SheetHeader>
            <div className="space-y-7 px-4 pb-8">
              <div className="flex flex-wrap items-center gap-2">
                {m.cliente ? (
                  <span className="rounded-full border-2 px-3 py-1 text-xs font-semibold" style={{ borderColor: SITUACAO[m.cliente.situacao].cor }}>
                    Cliente · {SITUACAO[m.cliente.situacao].nome}
                  </span>
                ) : <span className="rounded-full bg-muted px-3 py-1 text-xs font-semibold text-muted-foreground">Ainda não é cliente</span>}
                {m.adesao && <span className="rounded-full bg-[#e8f2fd] px-3 py-1 text-xs font-semibold text-primary">Aderiu ao Alfabetiza Pará</span>}
              </div>

              {!m.cliente && (
                <button type="button" onClick={() => navigate(etapa ? '/dono/funil' : `/dono/funil?novo=${m.codigo_ibge}`)}
                  className="flex w-full items-center gap-3 rounded-2xl bg-muted px-4 py-3 text-left transition-colors hover:bg-[#e8f2fd]">
                  <span className="grid size-9 shrink-0 place-items-center rounded-full bg-card text-primary"><SquareKanban className="size-4" /></span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-[0.6875rem] font-bold tracking-[0.12em] text-muted-foreground uppercase">Funil de vendas</span>
                    <span className="flex items-center gap-1.5 text-sm font-semibold">
                      {etapa ? <><span className="size-2 rounded-full" style={{ background: ETAPA[etapa].cor }} />{ETAPA[etapa].nome}</> : 'Adicionar ao funil'}
                    </span>
                  </span>
                  <ArrowRight className="size-4 text-muted-foreground" />
                </button>
              )}

              <dl className="grid grid-cols-3 gap-4">
                <div><dt className="text-[0.6875rem] font-bold tracking-[0.12em] text-muted-foreground uppercase">ICA {m.anoIca ?? ''}</dt><dd className="mt-1 text-[1.75rem] leading-none font-bold tracking-[-0.02em] tabular-nums">{m.icaAtual !== undefined ? `${fmt(m.icaAtual)}%` : '—'}</dd>{m.metaAtual !== undefined && <p className="text-xs text-muted-foreground">meta {fmt(m.metaAtual)}%</p>}</div>
                <div><dt className="text-[0.6875rem] font-bold tracking-[0.12em] text-muted-foreground uppercase">Escolas</dt><dd className="mt-1 text-[1.75rem] leading-none font-bold tracking-[-0.02em] tabular-nums">{m.escolas != null ? fmtInt(m.escolas) : '—'}</dd><p className="text-xs text-muted-foreground">no programa</p></div>
                <div><dt className="text-[0.6875rem] font-bold tracking-[0.12em] text-muted-foreground uppercase">Matrículas</dt><dd className="mt-1 text-[1.75rem] leading-none font-bold tracking-[-0.02em] tabular-nums">{m.matriculas != null ? fmtInt(m.matriculas) : '—'}</dd><p className="text-xs text-muted-foreground">1º e 2º ano</p></div>
              </dl>

              {anos.length > 0 && (
                <div>
                  <p className="mb-1 text-sm font-medium">ICA × meta até 2030</p>
                  <EvolucaoMeta dados={anos.map((ano) => ({ ano, meta: m.metas[ano], resultado: m.ica[ano] }))} anoAtual={m.anoIca} dominio={[0, 100]} />
                </div>
              )}

              {Object.keys(m.selo).length > 0 && (
                <div>
                  <p className="mb-2 text-sm font-medium">Selo CNCA</p>
                  <ul className="flex flex-wrap gap-2">
                    {Object.entries(m.selo).sort().map(([ano, n]) => (
                      <li key={ano} className="flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs">
                        <span className="size-2.5 rounded-full" style={{ background: COR_SELO[n] }} />{ano} · {NOME_SELO[n] ?? n}
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              <div className="space-y-3 border-t pt-5">
                {m.cliente && (
                  <Button className="w-full" onClick={() => abrirPainel(m.cliente!.id)}><LayoutDashboard /> Abrir o painel de {m.nome}</Button>
                )}
                <Button variant={m.cliente ? 'outline' : 'default'} className="w-full" disabled={importar.isPending} onClick={() => importar.mutate({ acao: 'municipio', codigo_ibge: m.codigo_ibge })}>
                  <DownloadCloud /> {importar.isPending ? 'Importando escolas e resultados…' : m.cliente ? 'Atualizar dados do Power BI' : 'Cadastrar como cliente e importar dados'}
                </Button>
                {importar.isSuccess && (
                  <p role="status" className="rounded-xl bg-[color-mix(in_srgb,var(--h-5)_12%,var(--card))] px-3 py-2 text-sm">
                    Importado: {fmtInt(importar.data.resumo.escolas ?? 0)} escolas e {fmtInt(importar.data.resumo.resultados_escola ?? 0)} resultados por escola.
                  </p>
                )}
                <ErroForm>{importar.error?.message}</ErroForm>
                {!m.cliente && <p className="text-xs text-muted-foreground">O município entra como cliente em implantação. Depois, convide a gerente de ensino em Municípios e contratos.</p>}
              </div>
            </div>
          </>
        )}
      </SheetContent>
    </Sheet>
  )
}
