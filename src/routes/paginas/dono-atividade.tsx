import { CheckCircle2, DownloadCloud, Loader2, XCircle } from 'lucide-react'
import { useState } from 'react'
import { ListaAtividade } from '@/components/carta/atividade'
import { CabecalhoPagina } from '@/components/carta/cabecalho'
import { ErroForm, Seletor } from '@/components/carta/campo'
import { fmtInt } from '@/components/carta/escala'
import { Painel } from '@/components/carta/painel'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { useClientes, useImportacoes, useImportar } from '@/lib/dono'

const quando = (iso: string) => new Date(iso).toLocaleString('pt-BR', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })
const ROTULO: Record<string, string> = {
  municipios: 'municípios', escolas: 'escolas', resultados_escola: 'resultados por escola', resultados_rede: 'resultados da rede',
  metas: 'metas', formacoes: 'formações', avaliacoes_formacao: 'avaliações de formação', selos: 'selos',
}
const STATUS: Record<string, { nome: string; icone: typeof CheckCircle2; cor: string }> = {
  executando: { nome: 'Executando', icone: Loader2, cor: 'text-primary' },
  concluida: { nome: 'Concluída', icone: CheckCircle2, cor: 'text-[#248a57]' },
  erro: { nome: 'Falhou', icone: XCircle, cor: 'text-[var(--h-2)]' },
}

export default function Atividade() {
  const importacoes = useImportacoes()
  const importar = useImportar()
  const clientes = useClientes()
  const [municipio, setMunicipio] = useState('')
  const ultimoPanorama = importacoes.data?.find((i) => !i.municipio && i.status === 'concluida')
  return (
    <>
      <CabecalhoPagina
        titulo="Atividade e importações"
        descricao={`O que as equipes fizeram na plataforma e o histórico de importações do Power BI.${ultimoPanorama ? ` Panorama do Pará atualizado em ${quando(ultimoPanorama.iniciado_em)}.` : ''}`}
        filtros={
          <Button disabled={importar.isPending} onClick={() => importar.mutate({ acao: 'panorama' })}>
            <DownloadCloud /> {importar.isPending ? 'Atualizando…' : 'Atualizar panorama do Pará'}
          </Button>
        }
      />
      <ErroForm>{importar.error?.message}</ErroForm>
      <div className="mt-2 grid grid-cols-1 gap-5 xl:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]">
        <Painel titulo="Ações das equipes" descricao="Últimas 100 alterações feitas por pessoas (auditoria)"
          acoes={(clientes.data?.length ?? 0) > 0 && (
            <Seletor aria-label="Filtrar por município" value={municipio} onChange={(e) => setMunicipio(e.target.value)} className="w-full sm:w-52">
              <option value="">Todos os municípios</option>
              {clientes.data!.map((c) => <option key={c.id} value={c.id}>{c.nome}</option>)}
            </Seletor>
          )}>
          <ListaAtividade limite={100} municipioId={municipio || undefined} />
        </Painel>
        <Painel titulo="Importações" descricao="Dados públicos do programa Alfabetiza Pará">
          {importacoes.isLoading ? <Skeleton className="h-40" /> : importacoes.data?.length ? (
            <ol className="divide-y">
              {importacoes.data.map((i) => (
                <li key={i.id} className="py-2.5 text-sm">
                  <p className="flex items-center justify-between gap-3">
                    <span className="font-medium">{i.municipio?.nome ?? 'Panorama do Pará'}</span>
                    {STATUS[i.status] && (() => { const st = STATUS[i.status]!; return (
                      <span className={`inline-flex items-center gap-1 text-xs font-semibold ${st.cor}`}><st.icone className={`size-3.5 ${i.status === 'executando' ? 'animate-spin' : ''}`} />{st.nome}</span>
                    ) })()}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {quando(i.iniciado_em)}
                    {i.resumo && ` · ${Object.entries(i.resumo as Record<string, number>).map(([k, v]) => `${fmtInt(v)} ${ROTULO[k] ?? k}`).join(', ')}`}
                    {i.erro && ` · ${i.erro}`}
                  </p>
                </li>
              ))}
            </ol>
          ) : <p className="text-sm text-muted-foreground">Nenhuma importação ainda.</p>}
        </Painel>
      </div>
    </>
  )
}
