import { Check, Circle, Compass } from 'lucide-react'
import { useEffect, useRef, useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router'
import { Campo, ErroForm } from '@/components/carta/campo'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { REGRAS_SENHA } from '@/lib/senha'
import { supabase } from '@/lib/supabase'


// Destino do link de convite: valida o link e pede a senha nova.
export function DefinirSenha() {
  const navigate = useNavigate()
  const validado = useRef(false)
  const [estado, setEstado] = useState<'validando' | 'pronto' | 'invalido'>('validando')
  const [senha, setSenha] = useState('')
  const [erro, setErro] = useState<string | null>(null)
  const [enviando, setEnviando] = useState(false)

  useEffect(() => {
    if (validado.current) return // o link só vale uma vez (StrictMode roda o efeito 2x)
    validado.current = true
    const q = new URLSearchParams(location.search)
    const token_hash = q.get('token_hash')
    const type = q.get('type') === 'recovery' ? 'recovery' : 'invite'
    if (!token_hash) return setEstado('invalido')
    supabase.auth.verifyOtp({ token_hash, type }).then(({ error }) => {
      history.replaceState(null, '', '/definir-senha') // tira o token da barra de endereço
      setEstado(error ? 'invalido' : 'pronto')
    })
  }, [])

  async function salvar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const confirmar = String(new FormData(e.currentTarget).get('confirmar'))
    if (!REGRAS_SENHA.every((r) => r.ok(senha))) return setErro('A senha ainda não atende a todas as regras.')
    if (senha !== confirmar) return setErro('As duas senhas não são iguais.')
    setEnviando(true)
    const { error } = await supabase.auth.updateUser({ password: senha })
    setEnviando(false)
    if (error) return setErro('Não foi possível salvar a senha. Tente outra.')
    navigate('/')
  }

  return (
    <main className="bg-background grid min-h-svh place-items-center p-6">
      <div className="cartao w-full max-w-sm p-8">
        <span className="mb-6 grid size-10 place-items-center rounded-xl bg-sidebar text-sidebar-primary">
          <Compass className="size-5" />
        </span>
        {estado === 'validando' && <p className="text-muted-foreground">Conferindo seu convite…</p>}
        {estado === 'invalido' && (
          <>
            <h1 className="text-xl font-semibold">Este link expirou ou já foi usado</h1>
            <p className="mt-2 text-sm text-muted-foreground">Peça a quem convidou você um novo link de acesso. Cada link vale por 1 hora e só pode ser usado uma vez.</p>
            <Button variant="outline" className="mt-6" onClick={() => navigate('/login')}>Ir para o login</Button>
          </>
        )}
        {estado === 'pronto' && (
          <form onSubmit={salvar} className="grid gap-3">
            <h1 className="text-2xl font-semibold tracking-[-0.02em]">Crie sua senha</h1>
            <p className="-mt-1 mb-2 text-sm text-muted-foreground">Você vai usar esta senha com o seu e-mail para entrar.</p>
            <Campo rotulo="Senha nova">
              <Input type="password" value={senha} onChange={(e) => setSenha(e.target.value)} autoComplete="new-password" required />
            </Campo>
            <ul className="grid gap-1 text-xs">
              {REGRAS_SENHA.map((r) => (
                <li key={r.texto} className={`flex items-center gap-1.5 ${r.ok(senha) ? 'text-[var(--h-6)]' : 'text-muted-foreground'}`}>
                  {r.ok(senha) ? <Check className="size-3.5" /> : <Circle className="size-3" />} {r.texto}
                </li>
              ))}
            </ul>
            <Campo rotulo="Repita a senha">
              <Input name="confirmar" type="password" autoComplete="new-password" required />
            </Campo>
            <ErroForm>{erro}</ErroForm>
            <Button type="submit" disabled={enviando} className="mt-2 h-10">{enviando ? 'Salvando…' : 'Salvar e entrar'}</Button>
          </form>
        )}
      </div>
    </main>
  )
}
