import { FileSpreadsheet, FileText, Printer } from 'lucide-react'
import { useState } from 'react'
import { AnaliseIA, TextoIA } from '@/components/carta/analise-ia'
import { CabecalhoPagina } from '@/components/carta/cabecalho'
import { ErroForm, Seletor } from '@/components/carta/campo'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { ANO_LETIVO, useConfig } from '@/lib/alunos'
import { useEscolasAf } from '@/lib/anos-finais'
import { useMunicipio } from '@/lib/dados'
import { exportarExcel, exportarWord, intervalo, montarRelatorio, useDadosRelatorio, type TipoPeriodo } from '@/lib/relatorio'

const MESES = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro']
const OPCOES: Record<TipoPeriodo, [number, string][]> = {
  mes: MESES.map((m, i) => [i + 1, m]),
  bimestre: [1, 2, 3, 4].map((b) => [b, `${b}º bimestre`]),
  semestre: [[1, '1º semestre'], [2, '2º semestre']],
  anual: [[0, 'Ano todo']],
}

// Relatórios automáticos do 6º ao 9º: juntam o que já foi lançado; exportam em PDF, Word e Excel
export default function Relatorios() {
  const municipio = useMunicipio().data
  const escolas = useEscolasAf().data ?? []
  const config = useConfig().data
  const [tipo, setTipo] = useState<TipoPeriodo>('bimestre')
  const [n, setN] = useState(Math.min(4, Math.floor(new Date().getMonth() / 3) + 1))
  const [ano, setAno] = useState(ANO_LETIVO)
  const [escola, setEscola] = useState(escolas.length === 1 ? escolas[0]!.id : '')
  const [erro, setErro] = useState<string | null>(null)
  const [ia, setIa] = useState<{ chave: string; texto: string } | null>(null)
  const dados = useDadosRelatorio(ano)

  const i = intervalo(tipo, ano, n)
  const unica = escolas.length === 1 ? escolas[0]!.id : escola
  const base = dados.data ? montarRelatorio(dados.data, i, escolas, unica || null, config) : []
  // A análise da IA vale só para o recorte em que foi gerada e entra no PDF, Word e Excel
  const chave = `${tipo}-${n}-${ano}-${unica}`
  const secoes = ia?.chave === chave ? [...base, { titulo: 'Análise do assistente de IA', resumo: [], texto: ia.texto, nota: 'Gerada por IA a partir dos números deste relatório. Revisada pela equipe antes do uso oficial.' }] : base
  const escopo = unica ? escolas.find((e) => e.id === unica)?.nome ?? 'Escola' : 'Anos finais da rede municipal'
  const titulo = `Relatório ${tipo === 'anual' ? 'anual' : tipo === 'mes' ? 'mensal' : tipo === 'bimestre' ? 'bimestral' : 'semestral'} · ${escopo}`
  const subtitulo = `${municipio?.nome ?? ''} · 6º ao 9º ano · ${i.nome} · gerado em ${new Date().toLocaleDateString('pt-BR')}`

  const mudarTipo = (t: TipoPeriodo) => { setTipo(t); setN(OPCOES[t][0]![0]) }
  async function excel() {
    setErro(null)
    try { await exportarExcel(titulo, subtitulo, secoes) } catch { setErro('Não foi possível gerar a planilha.') }
  }

  return (
    <>
      <CabecalhoPagina
        titulo="Relatórios"
        descricao="Gerados sozinhos a partir do que as escolas e a coordenação já lançaram. Nada precisa ser digitado de novo."
        filtros={<div className="flex flex-wrap gap-2 print:hidden">
          <Button variant="outline" className="h-10" onClick={() => window.print()} disabled={!secoes.length}><Printer /> PDF</Button>
          <Button variant="outline" className="h-10" onClick={() => exportarWord(titulo, subtitulo, secoes)} disabled={!secoes.length}><FileText /> Word</Button>
          <Button variant="outline" className="h-10" onClick={excel} disabled={!secoes.length}><FileSpreadsheet /> Excel</Button>
        </div>}
      />
      <div className="mb-5 grid grid-cols-2 gap-2 sm:flex sm:flex-wrap print:hidden">
        <Seletor aria-label="Tipo de relatório" value={tipo} onChange={(e) => mudarTipo(e.target.value as TipoPeriodo)} className="sm:w-40">
          <option value="mes">Mensal</option><option value="bimestre">Bimestral</option><option value="semestre">Semestral</option><option value="anual">Anual</option>
        </Seletor>
        {tipo !== 'anual' && (
          <Seletor aria-label="Período" value={n} onChange={(e) => setN(+e.target.value)} className="sm:w-40">
            {OPCOES[tipo].map(([v, nome]) => <option key={v} value={v}>{nome}</option>)}
          </Seletor>
        )}
        <Seletor aria-label="Ano letivo" value={ano} onChange={(e) => setAno(+e.target.value)} className="sm:w-28">
          {[ANO_LETIVO, ANO_LETIVO - 1, ANO_LETIVO - 2].map((a) => <option key={a} value={a}>{a}</option>)}
        </Seletor>
        {escolas.length > 1 && (
          <Seletor aria-label="Escola" value={escola} onChange={(e) => setEscola(e.target.value)} className="col-span-2 sm:w-80">
            <option value="">Consolidado da rede</option>
            {escolas.map((e) => <option key={e.id} value={e.id}>{e.nome}</option>)}
          </Seletor>
        )}
      </div>
      <ErroForm>{erro}</ErroForm>

      {base.length > 0 && <div className="mb-5"><AnaliseIA key={chave} recurso="relatorio" titulo={`${titulo} · ${i.nome}`} dados={base} onTexto={(t) => setIa(t ? { chave, texto: t } : null)} /></div>}

      {dados.isLoading ? <Skeleton className="h-[60svh]" /> : dados.error ? <ErroForm>Não foi possível carregar os dados do relatório.</ErroForm> : (
        <article id="relatorio" className="cartao grid gap-8 p-6 sm:p-10 print:p-0 print:shadow-none">
          <header className="border-b pb-5">
            <h2 className="text-2xl font-bold tracking-[-0.02em]">{titulo}</h2>
            <p className="mt-1 text-sm text-muted-foreground">{subtitulo}</p>
          </header>
          {secoes.map((s) => (
            <section key={s.titulo} className="grid gap-3 break-inside-avoid-page">
              <h3 className="text-lg font-bold tracking-[-0.015em]">{s.titulo}</h3>
              <dl className="grid gap-x-8 gap-y-1.5 text-sm sm:grid-cols-2">
                {s.resumo.map(([k, v]) => (
                  <div key={k} className="flex items-baseline gap-3 border-b border-dashed border-border/70 py-1">
                    <dt className="min-w-0 flex-1 text-muted-foreground">{k}</dt>
                    <dd className="text-right font-semibold tabular-nums">{v}</dd>
                  </div>
                ))}
              </dl>
              {s.barras && s.barras.length > 0 && (
                <ul className="grid gap-1.5 text-xs" aria-hidden>
                  {s.barras.map((b) => (
                    <li key={b.rotulo} className="flex items-center gap-3">
                      <span className="w-56 shrink-0 truncate text-muted-foreground">{b.rotulo}</span>
                      <span className="h-2 flex-1 overflow-hidden rounded-full bg-muted print:[print-color-adjust:exact]">
                        <span className="block h-full rounded-full bg-primary print:[print-color-adjust:exact]" style={{ width: `${Math.max(0, Math.min(100, b.valor))}%` }} />
                      </span>
                      <span className="w-12 text-right tabular-nums">{b.valor.toLocaleString('pt-BR', { maximumFractionDigits: 1 })}%</span>
                    </li>
                  ))}
                </ul>
              )}
              {s.tabela && (
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[520px] text-sm print:min-w-0">
                    <thead>
                      <tr className="border-b text-left text-xs text-muted-foreground">
                        {s.tabela.colunas.map((c, k) => <th key={c} className={`py-2 pr-3 font-medium ${k ? 'text-right' : ''}`}>{c}</th>)}
                      </tr>
                    </thead>
                    <tbody>
                      {s.tabela.linhas.map((l, r) => (
                        <tr key={r} className="border-b border-border/60">
                          {l.map((v, k) => <td key={k} className={`py-1.5 pr-3 ${k ? 'text-right tabular-nums' : 'font-medium'}`}>{v}</td>)}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
              {s.texto && <TextoIA texto={s.texto} />}
              {s.nota && <p className="text-xs text-muted-foreground">{s.nota}</p>}
            </section>
          ))}
          <footer className="text-xs text-muted-foreground">Bimestres considerados neste relatório: jan–mar, abr–jun, jul–set e out–dez.</footer>
        </article>
      )}
    </>
  )
}
