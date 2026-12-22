import { useQuery, useQueryClient } from '@tanstack/react-query'
import { ExternalLink, Plus, Trash2 } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { LinkAnexo } from '@/components/carta/anexo'
import { CabecalhoPagina } from '@/components/carta/cabecalho'
import { Campo, ErroForm, Seletor } from '@/components/carta/campo'
import { Vazio } from '@/components/carta/painel'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Skeleton } from '@/components/ui/skeleton'
import { Textarea } from '@/components/ui/textarea'
import { ANO_LETIVO } from '@/lib/alunos'
import { ACEITA, enviarAnexo } from '@/lib/anexos'
import { useEscolasAf } from '@/lib/anos-finais'
import { useMunicipio } from '@/lib/dados'
import { mensagemErro } from '@/lib/erros'
import { podeGerir } from '@/lib/permissoes'
import { useSessao } from '@/lib/sessao'
import { supabase } from '@/lib/supabase'

const TIPOS: Record<string, string> = {
  bimestral: 'Planejamento bimestral', sequencia: 'Sequência didática', recomposicao: 'Recomposição da aprendizagem',
  matriz: 'Matriz curricular', bncc: 'Habilidades da BNCC', metodologia: 'Metodologias ativas', material: 'Material de apoio', orientacao: 'Orientação pedagógica',
}
const COMPONENTES: Record<string, string> = {
  lingua_portuguesa: 'Língua Portuguesa', matematica: 'Matemática', ciencias: 'Ciências', historia: 'História', geografia: 'Geografia',
  ingles: 'Inglês', arte: 'Arte', educacao_fisica: 'Educação Física', ensino_religioso: 'Ensino Religioso',
}
const SITUACAO: Record<string, { nome: string; cor: string }> = {
  recebido: { nome: 'Recebido', cor: '#8e8e93' },
  em_execucao: { nome: 'Em execução', cor: '#0066cc' },
  concluido: { nome: 'Executado', cor: '#30a46c' },
}

// Central de planejamento unificado: a coordenação publica, as escolas confirmam e registram a execução
export default function Planejamento() {
  const { claims } = useSessao()
  const m = useMunicipio().data?.id
  const qc = useQueryClient()
  const escolas = useEscolasAf().data ?? []
  const [f, setF] = useState({ tipo: '', componente: '', ano: '', bimestre: '' })
  const [novo, setNovo] = useState(false)
  const [aberto, setAberto] = useState<string | null>(null)
  const [erro, setErro] = useState<string | null>(null)
  const gere = podeGerir(claims, 'anos_finais')
  const minhaEscola = claims?.papel === 'diretor' ? claims.escolaId : undefined
  const dados = useQuery({
    queryKey: ['planejamentos', m], enabled: !!m,
    queryFn: async () => {
      const [p, x] = await Promise.all([
        supabase.from('planejamentos').select('*').eq('municipio_id', m!).eq('segmento', 'anos_finais').eq('ano_letivo', ANO_LETIVO).order('criado_em', { ascending: false }),
        supabase.from('planejamento_execucao').select('*').eq('municipio_id', m!).eq('segmento', 'anos_finais'),
      ])
      if (p.error) throw p.error
      if (x.error) throw x.error
      return { planos: p.data, exec: x.data }
    },
  })
  const planos = (dados.data?.planos ?? []).filter((p) => (!f.tipo || p.tipo === f.tipo) && (!f.componente || p.componente === f.componente)
    && (!f.ano || p.ano_escolar === +f.ano) && (!f.bimestre || p.bimestre === +f.bimestre))
  const execDe = (id: string) => (dados.data?.exec ?? []).filter((x) => x.planejamento_id === id)

  async function marcar(planejamento: string, situacao: string) {
    if (!minhaEscola || !m) return
    setErro(null)
    const { error } = await supabase.from('planejamento_execucao').upsert({ planejamento_id: planejamento, escola_id: minhaEscola, municipio_id: m, segmento: 'anos_finais', situacao })
    if (error) return setErro(mensagemErro(error))
    await qc.invalidateQueries({ queryKey: ['planejamentos'] })
  }
  async function apagar(id: string, anexo: string | null) {
    if (!window.confirm('Apagar este planejamento? As confirmações das escolas também saem.')) return
    const { error } = await supabase.from('planejamentos').delete().eq('id', id)
    if (error) return setErro(mensagemErro(error))
    if (anexo) await supabase.storage.from('anexos').remove([anexo]) // o arquivo sai junto
    await qc.invalidateQueries({ queryKey: ['planejamentos'] })
  }
  const filtro = (k: keyof typeof f, rotulo: string, opcoes: [string, string][]) => (
    <Seletor aria-label={rotulo} value={f[k]} onChange={(e) => setF({ ...f, [k]: e.target.value })} className="w-full sm:w-auto">
      <option value="">{rotulo}</option>
      {opcoes.map(([v, n]) => <option key={v} value={v}>{n}</option>)}
    </Seletor>
  )

  return (
    <>
      <CabecalhoPagina
        titulo="Planejamento unificado"
        descricao={`Planejamentos, sequências, matrizes e materiais da rede para ${ANO_LETIVO}. Cada escola confirma o recebimento e registra a execução.`}
        filtros={gere && <Button className="h-10 px-5" onClick={() => setNovo(true)}><Plus /> Publicar</Button>}
      />
      <div className="mb-5 grid grid-cols-2 gap-2 sm:flex sm:flex-wrap">
        {filtro('tipo', 'Todos os tipos', Object.entries(TIPOS))}
        {filtro('componente', 'Todas as disciplinas', Object.entries(COMPONENTES))}
        {filtro('ano', 'Todos os anos', [6, 7, 8, 9].map((a) => [String(a), `${a}º ano`]))}
        {filtro('bimestre', 'Todos os bimestres', [1, 2, 3, 4].map((b) => [String(b), `${b}º bimestre`]))}
      </div>
      <ErroForm>{erro}</ErroForm>

      {dados.isLoading ? <Skeleton className="h-64" /> : !planos.length ? (
        <Vazio titulo="Nenhum planejamento aqui">{gere ? 'Publique o planejamento do bimestre: as escolas recebem e confirmam por aqui.' : 'Os planejamentos da rede aparecem aqui.'}</Vazio>
      ) : (
        <ol className="grid gap-4">
          {planos.map((p) => {
            const exec = execDe(p.id)
            const meu = exec.find((x) => x.escola_id === minhaEscola)
            const porEscola = new Map(exec.map((x) => [x.escola_id, x]))
            return (
              <li key={p.id} className="cartao grid gap-2 p-5 sm:p-6">
                <p className="text-xs font-semibold tracking-wide text-primary uppercase">
                  {[TIPOS[p.tipo], p.componente && COMPONENTES[p.componente], p.ano_escolar && `${p.ano_escolar}º ano`, p.bimestre && `${p.bimestre}º bimestre`].filter(Boolean).join(' · ')}
                </p>
                <h2 className="text-[1.0625rem] font-bold tracking-[-0.015em]">{p.titulo}</h2>
                {p.descricao && <p className="text-sm whitespace-pre-line text-muted-foreground">{p.descricao}</p>}
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
                  <LinkAnexo caminho={p.anexo} nome={p.anexo_nome} />
                  {p.link && <a href={p.link} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 text-sm font-medium text-primary hover:underline"><ExternalLink className="size-3.5" /> Abrir link</a>}
                </div>
                {minhaEscola && (
                  <div className="mt-2 flex flex-wrap gap-2" role="group" aria-label="Situação na escola">
                    {Object.entries(SITUACAO).map(([k, v]) => (
                      <Button key={k} size="sm" variant={meu?.situacao === k ? 'default' : 'outline'} aria-pressed={meu?.situacao === k} onClick={() => marcar(p.id, k)}>
                        {k === 'recebido' && !meu ? 'Confirmar recebimento' : v.nome}
                      </Button>
                    ))}
                  </div>
                )}
                {!minhaEscola && escolas.length > 0 && (
                  <>
                    <button type="button" onClick={() => setAberto(aberto === p.id ? null : p.id)} aria-expanded={aberto === p.id}
                      className="mt-1 flex items-center gap-2 text-left text-sm font-semibold text-primary">
                      Recebido por {exec.length} de {escolas.length} · executado em {exec.filter((x) => x.situacao === 'concluido').length}
                    </button>
                    {aberto === p.id && (
                      <ul className="grid gap-x-4 gap-y-1 rounded-2xl bg-muted p-3 text-sm sm:grid-cols-2">
                        {escolas.map((e) => {
                          const x = porEscola.get(e.id)
                          return (
                            <li key={e.id} className="flex min-h-8 items-center gap-2">
                              <span className="size-2 shrink-0 rounded-full" style={{ background: x ? SITUACAO[x.situacao]?.cor : '#d1d1d6' }} />
                              <span className="min-w-0 truncate">{e.nome}</span>
                              <span className="ml-auto shrink-0 text-xs text-muted-foreground">{x ? SITUACAO[x.situacao]?.nome : 'Não confirmou'}</span>
                            </li>
                          )
                        })}
                      </ul>
                    )}
                  </>
                )}
                {gere && (
                  <div><Button size="sm" variant="ghost" className="text-[var(--h-2)]" onClick={() => apagar(p.id, p.anexo)}><Trash2 /> Apagar</Button></div>
                )}
              </li>
            )
          })}
        </ol>
      )}
      {novo && <PublicarDialog onFechar={() => setNovo(false)} />}
    </>
  )
}

function PublicarDialog({ onFechar }: { onFechar: () => void }) {
  const m = useMunicipio().data?.id
  const qc = useQueryClient()
  const [erro, setErro] = useState<string | null>(null)
  const [salvando, setSalvando] = useState(false)
  async function salvar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (salvando || !m) return
    const f = new FormData(e.currentTarget)
    const link = String(f.get('link') ?? '').trim()
    if (link && !link.startsWith('https://')) return setErro('O link precisa começar com https://')
    const num = (k: string) => (f.get(k) ? Number(f.get(k)) : null)
    setSalvando(true)
    setErro(null)
    try {
      const anexo = await enviarAnexo(f.get('arquivo') as File | null, m, 'rede')
      const { error } = await supabase.from('planejamentos').insert({
        municipio_id: m, segmento: 'anos_finais', ano_letivo: ANO_LETIVO, tipo: String(f.get('tipo')),
        componente: String(f.get('componente')) || null, ano_escolar: num('ano'), bimestre: num('bimestre'),
        titulo: String(f.get('titulo')).trim(), descricao: String(f.get('descricao') ?? '').trim() || null, link: link || null, ...anexo,
      })
      if (error) throw new Error(mensagemErro(error))
      await qc.invalidateQueries({ queryKey: ['planejamentos'] })
      onFechar()
    } catch (err) {
      setErro(err instanceof Error ? err.message : 'Não foi possível publicar.')
    } finally {
      setSalvando(false)
    }
  }
  return (
    <Dialog open onOpenChange={(a) => !a && onFechar()}>
      <DialogContent className="max-h-[92svh] overflow-y-auto sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>Publicar planejamento</DialogTitle>
          <DialogDescription>Fica disponível para todas as escolas do 6º ao 9º, que confirmam o recebimento.</DialogDescription>
        </DialogHeader>
        <form onSubmit={salvar} className="grid gap-3 sm:grid-cols-2">
          <Campo rotulo="Tipo"><Seletor name="tipo">{Object.entries(TIPOS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</Seletor></Campo>
          <Campo rotulo="Disciplina"><Seletor name="componente" defaultValue=""><option value="">Todas</option>{Object.entries(COMPONENTES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</Seletor></Campo>
          <Campo rotulo="Ano escolar"><Seletor name="ano" defaultValue=""><option value="">6º ao 9º</option>{[6, 7, 8, 9].map((a) => <option key={a} value={a}>{a}º ano</option>)}</Seletor></Campo>
          <Campo rotulo="Bimestre"><Seletor name="bimestre" defaultValue=""><option value="">Ano todo</option>{[1, 2, 3, 4].map((b) => <option key={b} value={b}>{b}º bimestre</option>)}</Seletor></Campo>
          <Campo rotulo="Título" className="sm:col-span-2"><Input name="titulo" required minLength={3} maxLength={160} placeholder="Ex.: Matemática 9º ano · 1º bimestre" /></Campo>
          <Campo rotulo="Orientações" className="sm:col-span-2"><Textarea name="descricao" rows={4} maxLength={3000} placeholder="Habilidades, prazos e como executar." /></Campo>
          <Campo rotulo="Arquivo (opcional)" dica="PDF, Word, Excel, PowerPoint ou imagem, até 10 MB"><Input name="arquivo" type="file" accept={ACEITA} /></Campo>
          <Campo rotulo="Link (opcional)" dica="Drive, vídeo, site"><Input name="link" type="url" maxLength={500} placeholder="https://" /></Campo>
          <div className="sm:col-span-2"><ErroForm>{erro}</ErroForm></div>
          <DialogFooter className="sm:col-span-2">
            <Button type="button" variant="outline" onClick={onFechar}>Cancelar</Button>
            <Button type="submit" disabled={salvando}>{salvando ? 'Publicando…' : 'Publicar'}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
