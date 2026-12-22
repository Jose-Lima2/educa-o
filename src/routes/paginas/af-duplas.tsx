import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Check, Plus } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { faixaKpi, Kpi } from '@/components/carta/acompanhamento'
import { LinkAnexo } from '@/components/carta/anexo'
import { CabecalhoPagina } from '@/components/carta/cabecalho'
import { Campo, ErroForm, Seletor } from '@/components/carta/campo'
import { Painel, Vazio } from '@/components/carta/painel'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Skeleton } from '@/components/ui/skeleton'
import { Textarea } from '@/components/ui/textarea'
import { ACEITA, enviarAnexo } from '@/lib/anexos'
import { useEscolasAf } from '@/lib/anos-finais'
import { useMunicipio } from '@/lib/dados'
import { mensagemErro } from '@/lib/erros'
import { podeGerir } from '@/lib/permissoes'
import { useSessao } from '@/lib/sessao'
import { supabase } from '@/lib/supabase'

const TIPOS: Record<string, string> = {
  ficha_mensal: 'Ficha mensal da coordenação pedagógica', relatorio_mensal: 'Relatório mensal', relatorio_bimestral: 'Relatório bimestral',
  ata: 'Ata de reunião', acao_pedagogica: 'Ação pedagógica realizada',
  orientacao: 'Orientação da coordenação', devolutiva: 'Devolutiva pedagógica', visita_tecnica: 'Visita técnica',
}
const DA_ESCOLA = ['ficha_mensal', 'relatorio_mensal', 'relatorio_bimestral', 'ata', 'acao_pedagogica']
const mesAtual = () => new Date().toISOString().slice(0, 7)
const nomeMes = (m: string) => new Date(m + '-15T12:00:00').toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' })

// Duplas gestoras: entregas mensais da escola e o acompanhamento da coordenação
export default function DuplasGestoras() {
  const { claims } = useSessao()
  const m = useMunicipio().data?.id
  const escolas = useEscolasAf()
  const [mes, setMes] = useState(mesAtual)
  const [escola, setEscola] = useState('')
  const [novo, setNovo] = useState(false)
  const lanca = podeGerir(claims, 'anos_finais') || claims?.papel === 'diretor'
  const registros = useQuery({
    queryKey: ['gestao', m, mes], enabled: !!m,
    queryFn: async () => {
      const fim = new Date(mes + '-01T12:00:00'); fim.setMonth(fim.getMonth() + 1)
      const { data, error } = await supabase.from('gestao_registros').select('*').eq('municipio_id', m!).eq('segmento', 'anos_finais')
        .gte('referencia', `${mes}-01`).lt('referencia', fim.toISOString().slice(0, 10)).order('criado_em', { ascending: false })
      if (error) throw error
      return data
    },
  })
  const todas = escolas.data ?? []
  const doMes = registros.data ?? []
  const lista = doMes.filter((r) => !escola || r.escola_id === escola)
  const nomeEscola = new Map(todas.map((e) => [e.id, e.nome]))
  const conta = (id: string, tipo: string) => doMes.filter((r) => r.escola_id === id && r.tipo === tipo).length
  const entregaram = (tipo: string) => todas.filter((e) => conta(e.id, tipo)).length

  return (
    <>
      <CabecalhoPagina
        titulo="Duplas gestoras"
        descricao="Fichas, relatórios e atas que cada escola entrega no mês, e as orientações, devolutivas e visitas da coordenação."
        filtros={<>
          <Input type="month" aria-label="Mês" value={mes} max={mesAtual()} onChange={(e) => e.target.value && setMes(e.target.value)} className="w-44" />
          {lanca && <Button className="h-10 px-5" onClick={() => setNovo(true)}><Plus /> Registrar</Button>}
        </>}
      />

      <dl className={faixaKpi}>
        <Kpi rotulo="Fichas mensais" valor={`${entregaram('ficha_mensal')}/${todas.length}`} nota="escolas que entregaram no mês" />
        <Kpi rotulo="Relatórios mensais" valor={`${entregaram('relatorio_mensal')}/${todas.length}`} nota="escolas que entregaram no mês" />
        <Kpi rotulo="Visitas técnicas" valor={doMes.filter((r) => r.tipo === 'visita_tecnica').length} />
        <Kpi rotulo="Devolutivas" valor={doMes.filter((r) => r.tipo === 'devolutiva').length} />
      </dl>

      {registros.isLoading || escolas.isLoading ? <Skeleton className="h-80" /> : (
        <div className="grid gap-5">
          <Painel titulo={`Entregas de ${nomeMes(mes)}`} descricao="Clique na escola para ver só os registros dela">
            <div className="-mx-5 overflow-x-auto sm:-mx-6">
              <table className="w-full min-w-[640px] text-sm">
                <thead>
                  <tr className="border-b text-left text-xs text-muted-foreground">
                    <th className="px-5 py-2 font-medium sm:px-6">Escola</th>
                    <th className="py-2 text-center font-medium">Ficha mensal</th>
                    <th className="py-2 text-center font-medium">Relatório mensal</th>
                    <th className="py-2 text-right font-medium">Atas</th>
                    <th className="py-2 text-right font-medium">Visitas</th>
                    <th className="px-5 py-2 text-right font-medium sm:px-6">Devolutivas</th>
                  </tr>
                </thead>
                <tbody>
                  {todas.map((e) => (
                    <tr key={e.id} className={`border-b border-border/60 ${escola === e.id ? 'bg-muted' : ''}`}>
                      <td className="px-5 py-2.5 sm:px-6">
                        <button type="button" className="text-left font-medium hover:underline" onClick={() => setEscola(escola === e.id ? '' : e.id)} aria-pressed={escola === e.id}>{e.nome}</button>
                      </td>
                      {['ficha_mensal', 'relatorio_mensal'].map((t) => (
                        <td key={t} className="py-2.5 text-center">
                          {conta(e.id, t) ? <Check className="inline size-4 text-[#248a57]" aria-label="Entregue" /> : <span className="text-xs font-medium text-[var(--h-2)]">Pendente</span>}
                        </td>
                      ))}
                      <td className="py-2.5 text-right tabular-nums">{conta(e.id, 'ata')}</td>
                      <td className="py-2.5 text-right tabular-nums">{conta(e.id, 'visita_tecnica')}</td>
                      <td className="px-5 py-2.5 text-right tabular-nums sm:px-6">{conta(e.id, 'devolutiva')}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Painel>

          <Painel titulo={escola ? `Registros · ${nomeEscola.get(escola)}` : 'Registros do mês'}>
            {lista.length ? (
              <ul className="divide-y">
                {lista.map((r) => (
                  <li key={r.id} className="grid gap-1 py-3 text-sm">
                    <p className="text-xs font-semibold tracking-wide text-primary uppercase">{TIPOS[r.tipo]}</p>
                    <p className="font-medium">{r.titulo}</p>
                    <p className="text-xs text-muted-foreground">{nomeEscola.get(r.escola_id)} · {new Date(r.criado_em).toLocaleDateString('pt-BR')}</p>
                    {r.texto && <p className="whitespace-pre-line text-muted-foreground">{r.texto}</p>}
                    <LinkAnexo caminho={r.anexo} nome={r.anexo_nome} />
                  </li>
                ))}
              </ul>
            ) : <Vazio titulo="Nada registrado neste mês">A escola entrega aqui a ficha mensal, os relatórios e as atas; a coordenação registra orientações, devolutivas e visitas.</Vazio>}
          </Painel>
        </div>
      )}

      {novo && <RegistroDialog escolas={todas} mes={mes} diretor={claims?.papel === 'diretor'} onFechar={() => setNovo(false)} />}
    </>
  )
}

function RegistroDialog({ escolas, mes, diretor, onFechar }: { escolas: { id: string; nome: string }[]; mes: string; diretor: boolean; onFechar: () => void }) {
  const m = useMunicipio().data?.id
  const qc = useQueryClient()
  const [escola, setEscola] = useState(escolas.length === 1 ? escolas[0]!.id : '')
  const [erro, setErro] = useState<string | null>(null)
  const [salvando, setSalvando] = useState(false)
  const tipos = Object.entries(TIPOS).filter(([k]) => !diretor || DA_ESCOLA.includes(k))

  async function salvar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (salvando || !m) return
    const f = new FormData(e.currentTarget)
    setSalvando(true)
    setErro(null)
    try {
      const anexo = await enviarAnexo(f.get('arquivo') as File | null, m, escola)
      const { error } = await supabase.from('gestao_registros').insert({
        municipio_id: m, escola_id: escola, segmento: 'anos_finais', tipo: String(f.get('tipo')), referencia: `${f.get('mes')}-01`,
        titulo: String(f.get('titulo')).trim(), texto: String(f.get('texto') ?? '').trim() || null, ...anexo,
      })
      if (error) throw new Error(mensagemErro(error))
      await qc.invalidateQueries({ queryKey: ['gestao'] })
      onFechar()
    } catch (err) {
      setErro(err instanceof Error ? err.message : 'Não foi possível salvar.')
    } finally {
      setSalvando(false)
    }
  }

  return (
    <Dialog open onOpenChange={(a) => !a && onFechar()}>
      <DialogContent className="max-h-[92svh] overflow-y-auto sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>Novo registro</DialogTitle>
          <DialogDescription>{diretor ? 'Ficha mensal, relatório, ata ou ação pedagógica da escola.' : 'Orientação, devolutiva, visita técnica ou entrega de uma escola.'}</DialogDescription>
        </DialogHeader>
        <form onSubmit={salvar} className="grid gap-3 sm:grid-cols-2">
          <Campo rotulo="Escola" className="sm:col-span-2">
            <Seletor required value={escola} onChange={(e) => setEscola(e.target.value)}>
              {escolas.length > 1 && <option value="" disabled>Escolha a escola</option>}
              {escolas.map((x) => <option key={x.id} value={x.id}>{x.nome}</option>)}
            </Seletor>
          </Campo>
          <Campo rotulo="Tipo">
            <Seletor name="tipo" defaultValue={tipos[0]![0]}>
              {tipos.map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </Seletor>
          </Campo>
          <Campo rotulo="Mês de referência"><Input name="mes" type="month" required defaultValue={mes} max={mesAtual()} /></Campo>
          <Campo rotulo="Título" className="sm:col-span-2"><Input name="titulo" required minLength={2} maxLength={160} placeholder="Ex.: Ficha de acompanhamento de março" /></Campo>
          <Campo rotulo="Registro" className="sm:col-span-2"><Textarea name="texto" rows={5} maxLength={5000} placeholder="O que foi feito, combinados, encaminhamentos e prazos." /></Campo>
          <Campo rotulo="Anexo (opcional)" dica="PDF, Word, Excel, PowerPoint ou imagem, até 10 MB" className="sm:col-span-2"><Input name="arquivo" type="file" accept={ACEITA} /></Campo>
          <div className="sm:col-span-2"><ErroForm>{erro}</ErroForm></div>
          <DialogFooter className="sm:col-span-2">
            <Button type="button" variant="outline" onClick={onFechar}>Cancelar</Button>
            <Button type="submit" disabled={salvando || !escola}>{salvando ? 'Salvando…' : 'Registrar'}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
