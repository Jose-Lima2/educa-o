import { useQueryClient } from '@tanstack/react-query'
import { Check, Copy, MessageCircle } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { NOME_SEGMENTO } from '@/lib/permissoes'
import { supabase, type Papel } from '@/lib/supabase'
import { Campo, ErroForm, Seletor } from './campo'

export const NOME_PAPEL: Record<Papel, string> = {
  dono: 'Dono da plataforma',
  secretario: 'Secretário(a) de Educação',
  gerente: 'Gerente de Ensino',
  coordenador: 'Coordenação',
  diretor: 'Direção escolar',
}

// Chama a Edge Function e devolve o link (ou a mensagem de erro dela)
export async function chamarConvites(corpo: Record<string, unknown>): Promise<string> {
  const { data, error } = await supabase.functions.invoke('convites', { body: corpo })
  if (error) {
    const msg = await (error as { context?: Response }).context?.json().then((j) => j.erro).catch(() => null)
    throw new Error(msg ?? 'Não foi possível gerar o convite. Tente de novo.')
  }
  return data.link as string
}

// Mostra o link com copiar e WhatsApp (o e-mail do plano gratuito do Supabase não entrega convites)
export function LinkGerado({ link, nome }: { link: string; nome?: string }) {
  const [copiado, setCopiado] = useState(false)
  const texto = `Olá${nome ? `, ${nome.split(' ')[0]}` : ''}! Seu acesso ao Painel da Rede está pronto. Crie sua senha por este link (vale por 1 hora): ${link}`
  return (
    <div className="grid gap-3">
      <div className="flex gap-2">
        <Input readOnly value={link} onFocus={(e) => e.currentTarget.select()} aria-label="Link de acesso" className="font-mono text-xs" />
        <Button
          type="button"
          variant="outline"
          className="shrink-0"
          onClick={() => navigator.clipboard.writeText(link).then(() => { setCopiado(true); setTimeout(() => setCopiado(false), 2000) })}
        >
          {copiado ? <Check /> : <Copy />} {copiado ? 'Copiado' : 'Copiar'}
        </Button>
      </div>
      <Button asChild variant="secondary">
        <a href={`https://wa.me/?text=${encodeURIComponent(texto)}`} target="_blank" rel="noreferrer"><MessageCircle /> Enviar pelo WhatsApp</a>
      </Button>
      <p className="text-xs text-muted-foreground">O link vale por 1 hora e funciona uma vez. Se expirar, gere outro na lista da equipe.</p>
    </div>
  )
}

type Escola = { id: string; nome: string }

export function ConviteDialog({ aberto, onFechar, papeis, municipio, escolas = [], escolaId }: {
  aberto: boolean
  onFechar: () => void
  papeis: Papel[]
  municipio?: { id: string; nome: string } // só o dono escolhe o município
  escolas?: Escola[]
  escolaId?: string // já vem com a escola escolhida (botão Criar acesso)
}) {
  const qc = useQueryClient()
  const [papel, setPapel] = useState<Papel>(papeis[0]!)
  const [link, setLink] = useState<{ url: string; nome: string } | null>(null)
  const [erro, setErro] = useState<string | null>(null)
  const [enviando, setEnviando] = useState(false)

  async function convidar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const f = Object.fromEntries(new FormData(e.currentTarget))
    setEnviando(true)
    setErro(null)
    try {
      const url = await chamarConvites({ ...f, papel, municipio_id: municipio?.id })
      setLink({ url, nome: String(f.nome) })
      await qc.invalidateQueries({ queryKey: ['membros'] })
      await qc.invalidateQueries({ queryKey: ['contatos'] })
    } catch (err) {
      setErro((err as Error).message)
    } finally {
      setEnviando(false)
    }
  }

  return (
    <Dialog open={aberto} onOpenChange={(a) => !a && onFechar()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{link ? 'Acesso criado' : 'Convidar pessoa'}</DialogTitle>
          <DialogDescription>
            {link ? `Envie o link para ${link.nome}. Ao abrir, a pessoa cria a própria senha.` : municipio ? `Acesso de gestão para ${municipio.nome}.` : 'A pessoa recebe um link para criar a senha e entra já com o perfil certo.'}
          </DialogDescription>
        </DialogHeader>
        {link ? (
          <>
            <LinkGerado link={link.url} nome={link.nome} />
            <DialogFooter><Button onClick={onFechar}>Concluir</Button></DialogFooter>
          </>
        ) : (
          <form onSubmit={convidar} className="grid gap-3">
            <Campo rotulo="Nome completo"><Input name="nome" required minLength={3} autoFocus /></Campo>
            <Campo rotulo="E-mail"><Input name="email" type="email" required autoComplete="off" /></Campo>
            <Campo rotulo="Perfil">
              <Seletor value={papel} onChange={(e) => setPapel(e.target.value as Papel)}>
                {papeis.map((p) => <option key={p} value={p}>{NOME_PAPEL[p]}</option>)}
              </Seletor>
            </Campo>
            {papel === 'coordenador' && (
              <Campo rotulo="Segmento que vai coordenar">
                <Seletor name="segmento" defaultValue="anos_iniciais">
                  {Object.entries(NOME_SEGMENTO).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                </Seletor>
              </Campo>
            )}
            {papel === 'diretor' && (
              <Campo rotulo="Escola" dica={escolas.length ? undefined : 'Cadastre a escola primeiro, na aba Escolas.'}>
                <Seletor name="escola_id" required defaultValue={escolaId ?? ''}>
                  <option value="">Escolha a escola</option>
                  {escolas.map((e) => <option key={e.id} value={e.id}>{e.nome}</option>)}
                </Seletor>
              </Campo>
            )}
            <ErroForm>{erro}</ErroForm>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={onFechar}>Cancelar</Button>
              <Button type="submit" disabled={enviando}>{enviando ? 'Gerando…' : 'Gerar link de acesso'}</Button>
            </DialogFooter>
          </form>
        )}
      </DialogContent>
    </Dialog>
  )
}

// Lista da equipe com "novo link" (para quando o anterior expirou)
export function ListaEquipe({ membros, podeGerarLink, mostrarMunicipio }: {
  membros: { user_id: string; nome: string | null; email: string | null; papel: Papel; segmento: string | null; escola?: { nome: string } | null; municipio?: { nome: string } | null }[]
  podeGerarLink: (papel: Papel) => boolean
  mostrarMunicipio?: boolean
}) {
  const [link, setLink] = useState<{ url: string; nome: string } | null>(null)
  const [erro, setErro] = useState<string | null>(null)
  const [gerando, setGerando] = useState<string | null>(null)

  async function novoLink(m: { user_id: string; nome: string | null }) {
    setGerando(m.user_id)
    setErro(null)
    try {
      setLink({ url: await chamarConvites({ acao: 'novo_link', user_id: m.user_id }), nome: m.nome ?? '' })
    } catch (e) {
      setErro((e as Error).message)
    } finally {
      setGerando(null)
    }
  }

  return (
    <>
      <ErroForm>{erro}</ErroForm>
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b text-left text-xs text-muted-foreground">
              <th className="py-2 pr-3 font-medium">Pessoa</th>
              <th className="hidden py-2 pr-3 font-medium sm:table-cell">Perfil</th>
              {mostrarMunicipio && <th className="hidden py-2 pr-3 font-medium md:table-cell">Município</th>}
              <th className="py-2 font-medium"><span className="sr-only">Ações</span></th>
            </tr>
          </thead>
          <tbody>
            {membros.map((m) => (
              <tr key={m.user_id} className="border-b border-border/60 last:border-0">
                <td className="py-3 pr-3">
                  <p className="font-medium">{m.nome ?? 'Sem nome'}</p>
                  <p className="break-all text-muted-foreground">{m.email}</p>
                  <p className="text-muted-foreground sm:hidden">{NOME_PAPEL[m.papel]}{mostrarMunicipio && m.municipio ? ` · ${m.municipio.nome}` : ''}</p>
                </td>
                <td className="hidden py-3 pr-3 sm:table-cell">
                  {NOME_PAPEL[m.papel]}
                  {m.segmento && <span className="text-muted-foreground"> · {NOME_SEGMENTO[m.segmento as keyof typeof NOME_SEGMENTO]}</span>}
                  {m.escola && <span className="text-muted-foreground"> · {m.escola.nome}</span>}
                </td>
                {mostrarMunicipio && <td className="hidden py-3 pr-3 md:table-cell">{m.municipio?.nome}</td>}
                <td className="py-3 text-right">
                  {podeGerarLink(m.papel) && (
                    <Button variant="outline" size="sm" disabled={gerando === m.user_id} onClick={() => novoLink(m)}>
                      {gerando === m.user_id ? 'Gerando…' : 'Novo link de acesso'}
                    </Button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <Dialog open={!!link} onOpenChange={(a) => !a && setLink(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Novo link de acesso</DialogTitle>
            <DialogDescription>Com ele, {link?.nome || 'a pessoa'} cria ou troca a senha.</DialogDescription>
          </DialogHeader>
          {link && <LinkGerado link={link.url} nome={link.nome} />}
        </DialogContent>
      </Dialog>
    </>
  )
}
