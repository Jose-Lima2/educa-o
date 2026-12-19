import { motion, useReducedMotion } from 'motion/react'
import { lazy, Suspense, useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router'
import { Marca } from '@/components/carta/marca'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { supabase } from '@/lib/supabase'

const LoginMapa = lazy(() => import('@/components/carta/login-mapa').then((m) => ({ default: m.LoginMapa })))

export function Login() {
  const navigate = useNavigate()
  const reduzir = useReducedMotion()
  const [erro, setErro] = useState<string | null>(null)
  const [enviando, setEnviando] = useState(false)

  async function entrar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const form = new FormData(e.currentTarget)
    setEnviando(true)
    const { error } = await supabase.auth.signInWithPassword({
      email: String(form.get('email')),
      password: String(form.get('senha')),
    })
    setEnviando(false)
    // Mensagem genérica: não revela se o e-mail existe.
    if (error) return setErro('E-mail ou senha incorretos. Confira e tente de novo.')
    navigate('/')
  }

  const sobe = (ordem: number) => ({
    initial: reduzir ? false : { opacity: 0, y: 14 },
    animate: { opacity: 1, y: 0 },
    transition: { duration: 0.7, ease: [0.16, 1, 0.3, 1] as const, delay: 0.05 + ordem * 0.07 },
  })

  return (
    // Uma coluna no celular; duas a partir de 1024px. A altura sempre cabe na tela (svh) e rola só se faltar espaço.
    <main className="grid min-h-svh bg-white lg:h-svh lg:grid-cols-2">
      <section className="flex min-h-svh flex-col px-6 py-6 sm:px-10 lg:min-h-0 lg:overflow-y-auto lg:px-[clamp(2.5rem,5vw,5rem)] lg:py-8">
        <motion.div {...sobe(0)} className="flex items-center gap-2.5 text-primary">
          <Marca className="size-6" />
          <span className="text-base font-semibold tracking-[-0.02em] text-foreground">Painel da Rede</span>
        </motion.div>

        <div className="mx-auto my-auto w-full max-w-[400px] py-10 lg:mx-0 [@media(max-height:720px)]:py-5">
          <motion.h1 {...sobe(1)} className="text-[clamp(2rem,1.2rem+2.6vw,3rem)] leading-[1.08] font-semibold tracking-[-0.03em] text-balance [@media(max-height:720px)]:text-[clamp(1.75rem,1rem+2vw,2.5rem)]">
            Alfabetização na rede, escola por escola.
          </motion.h1>
          <motion.p {...sobe(2)} className="mt-3 text-[1.0625rem] leading-normal text-muted-foreground">
            Entre com o e-mail e a senha do seu convite.
          </motion.p>

          <motion.form {...sobe(3)} onSubmit={entrar} className="mt-8 grid gap-4 [@media(max-height:720px)]:mt-6">
            <label className="grid gap-1.5 text-sm font-medium">
              E-mail
              <Input name="email" type="email" required autoComplete="email" inputMode="email" className="h-11 rounded-[11px] border-[#d2d2d7] bg-white px-4 text-base shadow-none" />
            </label>
            <label className="grid gap-1.5 text-sm font-medium">
              Senha
              <Input name="senha" type="password" required autoComplete="current-password" className="h-11 rounded-[11px] border-[#d2d2d7] bg-white px-4 text-base shadow-none" />
            </label>
            {erro && <p role="alert" className="rounded-[11px] bg-destructive/5 px-4 py-3 text-sm text-destructive">{erro}</p>}
            <Button type="submit" disabled={enviando} className="mt-1 h-11 text-base font-normal">{enviando ? 'Entrando…' : 'Entrar'}</Button>
          </motion.form>
        </div>

        <p className="text-xs leading-relaxed text-muted-foreground">Acesso só por convite da secretaria de educação do seu município.</p>
      </section>

      <aside className="hidden lg:block lg:min-h-0">
        <Suspense fallback={<div className="h-full bg-[#eaf2fb]" />}>
          <LoginMapa />
        </Suspense>
      </aside>
    </main>
  )
}
