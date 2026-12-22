import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Pencil, ShieldCheck } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { CabecalhoPagina } from '@/components/carta/cabecalho'
import { Campo, ErroForm, Seletor } from '@/components/carta/campo'
import { Painel } from '@/components/carta/painel'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Skeleton } from '@/components/ui/skeleton'
import { Textarea } from '@/components/ui/textarea'
import { ANO_LETIVO } from '@/lib/alunos'
import { useEscolasAf } from '@/lib/anos-finais'
import { useMunicipio } from '@/lib/dados'
import type { Tables } from '@/lib/database.types'
import { mensagemErro } from '@/lib/erros'
import { podeLancar } from '@/lib/permissoes'
import { useSessao } from '@/lib/sessao'
import { supabase } from '@/lib/supabase'

type Registro = Tables<'inclusao_registros'>
const CAMPOS = [
  ['alunos_aee', 'Alunos no AEE'], ['adaptacoes', 'Adaptações pedagógicas'], ['acoes_inclusivas', 'Ações inclusivas'],
  ['casos_bullying', 'Situações de bullying'], ['casos_violencia', 'Violência escolar'], ['encaminhamentos', 'Encaminhamentos'],
] as const

// Inclusão e demandas psicossociais: só números institucionais por escola e bimestre (LGPD)
export default function Inclusao() {
  const { claims } = useSessao()
  const m = useMunicipio().data?.id
  const escolas = useEscolasAf()
  const [bimestre, setBimestre] = useState(Math.min(4, Math.floor(new Date().getMonth() / 3) + 1))
  const [editar, setEditar] = useState<{ id: string; nome: string } | null>(null)
  const registros = useQuery({
    queryKey: ['inclusao', m], enabled: !!m,
    queryFn: async () => {
      const { data, error } = await supabase.from('inclusao_registros').select('*').eq('municipio_id', m!).eq('segmento', 'anos_finais').eq('ano_letivo', ANO_LETIVO)
      if (error) throw error
      return data
    },
  })
  const doBim = (registros.data ?? []).filter((r) => r.bimestre === bimestre)
  const de = (id: string) => doBim.find((r) => r.escola_id === id)
  const total = (k: (typeof CAMPOS)[number][0]) => doBim.reduce((a, r) => a + (r[k] ?? 0), 0)

  return (
    <>
      <CabecalhoPagina
        titulo="Inclusão e demandas psicossociais"
        descricao="Acompanhamento institucional do AEE, das adaptações, das ações inclusivas e das situações de bullying e violência."
        filtros={<Seletor aria-label="Bimestre" value={bimestre} onChange={(e) => setBimestre(+e.target.value)} className="w-44">
          {[1, 2, 3, 4].map((b) => <option key={b} value={b}>{b}º bimestre {ANO_LETIVO}</option>)}
        </Seletor>}
      />
      <p className="mb-5 flex items-start gap-2.5 rounded-2xl bg-muted px-4 py-3 text-sm">
        <ShieldCheck className="mt-0.5 size-4 shrink-0 text-primary" />
        <span>Aqui entram só números por escola. Nomes, diagnósticos, laudos e relatos ficam com a equipe responsável, fora do sistema, por sigilo profissional e pela LGPD.</span>
      </p>

      {registros.isLoading ? <Skeleton className="h-80" /> : (
        <Painel titulo={`${bimestre}º bimestre`} descricao={`${doBim.length} de ${escolas.data?.length ?? 0} escolas lançaram`}>
          <div className="-mx-5 overflow-x-auto sm:-mx-6">
            <table className="w-full min-w-[760px] text-sm">
              <thead>
                <tr className="border-b text-left text-xs text-muted-foreground">
                  <th className="px-5 py-2 font-medium sm:px-6">Escola</th>
                  {CAMPOS.map(([k, n]) => <th key={k} className="py-2 text-right font-medium">{n}</th>)}
                  <th className="px-5 sm:px-6"><span className="sr-only">Editar</span></th>
                </tr>
              </thead>
              <tbody>
                {(escolas.data ?? []).map((e) => {
                  const r = de(e.id)
                  return (
                    <tr key={e.id} className="border-b border-border/60">
                      <td className="px-5 py-2.5 font-medium sm:px-6">{e.nome}{r?.observacao && <p className="text-xs font-normal text-muted-foreground">{r.observacao}</p>}</td>
                      {CAMPOS.map(([k]) => <td key={k} className="py-2.5 text-right tabular-nums">{r?.[k] ?? '—'}</td>)}
                      <td className="px-5 py-2.5 text-right sm:px-6">
                        {podeLancar(claims, 'anos_finais', e.id) && (
                          <Button variant="ghost" size="icon" className="size-8" aria-label={`Lançar ${e.nome}`} onClick={() => setEditar(e)}><Pencil /></Button>
                        )}
                      </td>
                    </tr>
                  )
                })}
                {(escolas.data?.length ?? 0) > 1 && (
                  <tr className="font-semibold">
                    <td className="px-5 py-2.5 sm:px-6">Rede</td>
                    {CAMPOS.map(([k]) => <td key={k} className="py-2.5 text-right tabular-nums">{total(k)}</td>)}
                    <td />
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </Painel>
      )}

      {editar && <LancarDialog escola={editar} bimestre={bimestre} atual={de(editar.id)} onFechar={() => setEditar(null)} />}
    </>
  )
}

function LancarDialog({ escola, bimestre, atual, onFechar }: { escola: { id: string; nome: string }; bimestre: number; atual?: Registro; onFechar: () => void }) {
  const m = useMunicipio().data?.id
  const qc = useQueryClient()
  const [erro, setErro] = useState<string | null>(null)
  const [salvando, setSalvando] = useState(false)
  async function salvar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (salvando) return
    const f = new FormData(e.currentTarget)
    const num = (k: string) => { const v = String(f.get(k) ?? '').trim(); return v ? Number(v) : null }
    setSalvando(true)
    const { error } = await supabase.from('inclusao_registros').upsert({
      escola_id: escola.id, municipio_id: m!, segmento: 'anos_finais', ano_letivo: ANO_LETIVO, bimestre,
      ...Object.fromEntries(CAMPOS.map(([k]) => [k, num(k)])), observacao: String(f.get('observacao') ?? '').trim() || null, atualizado_em: new Date().toISOString(),
    })
    setSalvando(false)
    if (error) return setErro(mensagemErro(error))
    await qc.invalidateQueries({ queryKey: ['inclusao'] })
    onFechar()
  }
  return (
    <Dialog open onOpenChange={(a) => !a && onFechar()}>
      <DialogContent className="max-h-[92svh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{escola.nome}</DialogTitle>
          <DialogDescription>{bimestre}º bimestre de {ANO_LETIVO} · somente quantidades</DialogDescription>
        </DialogHeader>
        <form onSubmit={salvar} className="grid grid-cols-2 gap-3">
          {CAMPOS.map(([k, n]) => <Campo key={k} rotulo={n}><Input name={k} type="number" min={0} max={5000} defaultValue={atual?.[k] ?? ''} /></Campo>)}
          <Campo rotulo="Observação institucional" dica="Sem nomes ou dados pessoais" className="col-span-2"><Textarea name="observacao" rows={2} maxLength={1000} defaultValue={atual?.observacao ?? ''} /></Campo>
          <div className="col-span-2"><ErroForm>{erro}</ErroForm></div>
          <DialogFooter className="col-span-2">
            <Button type="button" variant="outline" onClick={onFechar}>Cancelar</Button>
            <Button type="submit" disabled={salvando}>{salvando ? 'Salvando…' : 'Salvar'}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
