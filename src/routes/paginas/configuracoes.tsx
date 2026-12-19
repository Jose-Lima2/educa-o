import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Check, Circle } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { CabecalhoPagina } from '@/components/carta/cabecalho'
import { Campo, ErroForm } from '@/components/carta/campo'
import { Painel } from '@/components/carta/painel'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Skeleton } from '@/components/ui/skeleton'
import { mensagemErro } from '@/lib/erros'
import { REGRAS_SENHA } from '@/lib/senha'
import { useSessao } from '@/lib/sessao'
import { supabase } from '@/lib/supabase'

const NOME_PAPEL = { dono: 'Dono da plataforma', secretario: 'Secretário(a) de Educação', gerente: 'Gerente de Ensino', coordenador: 'Coordenação', diretor: 'Direção escolar' } as const

// (91) 98888-7777 enquanto digita; no banco fica só o número
function mascaraTelefone(v: string) {
  const d = v.replace(/\D/g, '').slice(0, 11)
  if (d.length <= 2) return d
  if (d.length <= 6) return `(${d.slice(0, 2)}) ${d.slice(2)}`
  if (d.length <= 10) return `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}`
  return `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`
}

export default function Configuracoes() {
  const { sessao } = useSessao()
  const id = sessao?.user.id
  const perfil = useQuery({
    queryKey: ['meu-perfil', id],
    enabled: !!id,
    queryFn: async () => {
      const { data, error } = await supabase.from('membros')
        .select('nome, telefone, papel, municipio:municipios(nome, uf), escola:escolas(nome)')
        .eq('user_id', id!).maybeSingle()
      if (error) throw error
      return data
    },
  })

  return (
    <>
      <CabecalhoPagina titulo="Configurações" descricao="Seus dados de contato e a senha de acesso." />
      <div className="grid grid-cols-1 items-start gap-5 xl:grid-cols-2">
        {perfil.isLoading || !perfil.data ? <Skeleton className="h-96 rounded-[24px]" /> : (
          <FormPerfil key={id} email={sessao?.user.email ?? ''} dados={perfil.data} />
        )}
        <FormSenha />
      </div>
    </>
  )
}

type Perfil = { nome: string | null; telefone: string | null; papel: keyof typeof NOME_PAPEL; municipio: { nome: string; uf: string } | null; escola: { nome: string } | null }

function FormPerfil({ email, dados }: { email: string; dados: Perfil }) {
  const qc = useQueryClient()
  const [nome, setNome] = useState(dados.nome ?? '')
  const [telefone, setTelefone] = useState(mascaraTelefone(dados.telefone ?? ''))
  const salvar = useMutation({
    mutationFn: async () => {
      const { error } = await supabase.rpc('atualizar_perfil', { p_nome: nome, p_telefone: telefone })
      if (error) throw error
    },
    onSuccess: () => Promise.all([qc.invalidateQueries({ queryKey: ['meu-perfil'] }), qc.invalidateQueries({ queryKey: ['meu-nome'] })]),
  })
  const digitos = telefone.replace(/\D/g, '')
  const telefoneOk = !digitos || digitos.length >= 10

  function enviar(e: FormEvent) {
    e.preventDefault()
    if (nome.trim().length < 2 || !telefoneOk) return
    salvar.mutate()
  }

  return (
    <Painel titulo="Perfil" descricao="Como você aparece para a equipe e por onde falam com você.">
      <form onSubmit={enviar} className="grid gap-4">
        <Campo rotulo="Nome completo">
          <Input value={nome} onChange={(e) => { setNome(e.target.value); salvar.reset() }} autoComplete="name" required minLength={2} maxLength={120} />
        </Campo>
        <Campo rotulo="Telefone / WhatsApp" dica={telefoneOk ? 'Com DDD. Usado só pela equipe da rede.' : 'Informe o DDD e o número completo.'}>
          <Input value={telefone} onChange={(e) => { setTelefone(mascaraTelefone(e.target.value)); salvar.reset() }} type="tel" inputMode="tel" autoComplete="tel" placeholder="(91) 98888-7777" aria-invalid={!telefoneOk} />
        </Campo>
        <Campo rotulo="E-mail" dica="É o seu login. Para trocar, peça a quem convidou você.">
          <Input value={email} readOnly disabled />
        </Campo>
        <dl className="grid grid-cols-1 gap-3 rounded-2xl bg-muted px-4 py-3.5 text-sm sm:grid-cols-2">
          <div><dt className="text-[0.6875rem] font-bold tracking-[0.12em] text-muted-foreground uppercase">Perfil</dt><dd className="mt-0.5 font-medium">{NOME_PAPEL[dados.papel]}</dd></div>
          <div><dt className="text-[0.6875rem] font-bold tracking-[0.12em] text-muted-foreground uppercase">Lotação</dt><dd className="mt-0.5 font-medium">{dados.escola?.nome ?? (dados.municipio ? `${dados.municipio.nome} · ${dados.municipio.uf}` : 'Todos os municípios')}</dd></div>
        </dl>
        <ErroForm>{salvar.error && mensagemErro(salvar.error)}</ErroForm>
        <div className="flex items-center gap-3">
          <Button type="submit" disabled={salvar.isPending}>{salvar.isPending ? 'Salvando…' : 'Salvar alterações'}</Button>
          {salvar.isSuccess && <span role="status" className="inline-flex items-center gap-1.5 text-sm font-medium text-[var(--h-6)]"><Check className="size-4" /> Salvo</span>}
        </div>
      </form>
    </Painel>
  )
}

function FormSenha() {
  const [senha, setSenha] = useState('')
  const [erro, setErro] = useState<string | null>(null)
  const [ok, setOk] = useState(false)
  const [enviando, setEnviando] = useState(false)

  async function enviar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const form = e.currentTarget
    const confirmar = String(new FormData(form).get('confirmar'))
    setErro(null); setOk(false)
    if (!REGRAS_SENHA.every((r) => r.ok(senha))) return setErro('A senha ainda não atende a todas as regras.')
    if (senha !== confirmar) return setErro('As duas senhas não são iguais.')
    setEnviando(true)
    const { error } = await supabase.auth.updateUser({ password: senha })
    setEnviando(false)
    if (error) return setErro('Não foi possível trocar a senha. Tente outra.')
    setSenha(''); form.reset(); setOk(true)
  }

  return (
    <Painel titulo="Senha" descricao="Troque a senha que você usa para entrar.">
      <form onSubmit={enviar} className="grid gap-4">
        <Campo rotulo="Senha nova">
          <Input type="password" value={senha} onChange={(e) => { setSenha(e.target.value); setOk(false) }} autoComplete="new-password" required />
        </Campo>
        <ul className="grid gap-1 text-xs">
          {REGRAS_SENHA.map((r) => (
            <li key={r.texto} className={`flex items-center gap-1.5 ${r.ok(senha) ? 'text-[var(--h-6)]' : 'text-muted-foreground'}`}>
              {r.ok(senha) ? <Check className="size-3.5" /> : <Circle className="size-3" />} {r.texto}
            </li>
          ))}
        </ul>
        <Campo rotulo="Repita a senha nova">
          <Input name="confirmar" type="password" autoComplete="new-password" required />
        </Campo>
        <ErroForm>{erro}</ErroForm>
        <div className="flex items-center gap-3">
          <Button type="submit" disabled={enviando}>{enviando ? 'Salvando…' : 'Trocar senha'}</Button>
          {ok && <span role="status" className="inline-flex items-center gap-1.5 text-sm font-medium text-[var(--h-6)]"><Check className="size-4" /> Senha trocada</span>}
        </div>
      </form>
    </Painel>
  )
}
