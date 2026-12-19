import { useQueryClient } from '@tanstack/react-query'
import { useState, type FormEvent } from 'react'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import type { Tables } from '@/lib/database.types'
import { mensagemErro } from '@/lib/erros'
import { useSessao } from '@/lib/sessao'
import { supabase } from '@/lib/supabase'
import { Campo, ErroForm } from './campo'

export type Palestrante = Tables<'palestrantes'>

const texto = (f: FormData, k: string) => String(f.get(k) ?? '').trim() || null

// Cadastro e edição de palestrante/formador
export function PalestranteDialog({ aberto, onFechar, palestrante, onSalvo }: {
  aberto: boolean
  onFechar: () => void
  palestrante?: Palestrante | null
  onSalvo?: (p: Palestrante) => void
}) {
  const { claims } = useSessao()
  const qc = useQueryClient()
  const [erro, setErro] = useState<string | null>(null)
  const [salvando, setSalvando] = useState(false)

  async function salvar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    e.stopPropagation() // pode estar dentro do formulário do evento
    const f = new FormData(e.currentTarget)
    const dados = {
      nome: String(f.get('nome')).trim(),
      titulacao: texto(f, 'titulacao'),
      instituicao: texto(f, 'instituicao'),
      email: texto(f, 'email'),
      telefone: texto(f, 'telefone'),
      mini_curriculo: texto(f, 'mini_curriculo'),
    }
    setSalvando(true)
    const r = palestrante
      ? await supabase.from('palestrantes').update(dados).eq('id', palestrante.id).select().single()
      : await supabase.from('palestrantes').insert({
          ...dados,
          municipio_id: claims!.municipioId!,
          segmento: claims?.papel === 'coordenador' ? claims.segmento! : null,
        }).select().single()
    setSalvando(false)
    if (r.error) return setErro(mensagemErro(r.error))
    await qc.invalidateQueries({ queryKey: ['palestrantes'] })
    onSalvo?.(r.data)
    onFechar()
  }

  return (
    <Dialog open={aberto} onOpenChange={(a) => { if (!a) { setErro(null); onFechar() } }}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{palestrante ? 'Editar palestrante' : 'Cadastrar palestrante'}</DialogTitle>
          <DialogDescription>Quem conduz a formação. Os contatos ficam visíveis para a equipe da rede.</DialogDescription>
        </DialogHeader>
        <form onSubmit={salvar} className="grid gap-3 sm:grid-cols-2">
          <Campo rotulo="Nome completo" className="sm:col-span-2">
            <Input name="nome" required minLength={2} defaultValue={palestrante?.nome} autoFocus />
          </Campo>
          <Campo rotulo="Titulação" dica="Ex.: Mestra em Educação">
            <Input name="titulacao" defaultValue={palestrante?.titulacao ?? ''} />
          </Campo>
          <Campo rotulo="Instituição">
            <Input name="instituicao" defaultValue={palestrante?.instituicao ?? ''} />
          </Campo>
          <Campo rotulo="E-mail">
            <Input name="email" type="email" defaultValue={palestrante?.email ?? ''} />
          </Campo>
          <Campo rotulo="Telefone / WhatsApp">
            <Input name="telefone" type="tel" inputMode="tel" defaultValue={palestrante?.telefone ?? ''} />
          </Campo>
          <Campo rotulo="Minicurrículo" className="sm:col-span-2">
            <Textarea name="mini_curriculo" rows={3} defaultValue={palestrante?.mini_curriculo ?? ''} />
          </Campo>
          <div className="sm:col-span-2"><ErroForm>{erro}</ErroForm></div>
          <DialogFooter className="sm:col-span-2">
            <Button type="button" variant="outline" onClick={onFechar}>Cancelar</Button>
            <Button type="submit" disabled={salvando}>{salvando ? 'Salvando…' : 'Salvar palestrante'}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
