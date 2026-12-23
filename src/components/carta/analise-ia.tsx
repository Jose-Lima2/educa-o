import { Sparkles } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { supabase } from '@/lib/supabase'

type Recurso = 'relatorio' | 'habilidades' | 'rendimento' | 'busca_ativa'

// Negrito (**texto**) sem HTML vindo da IA: só vira <strong>
function linha(t: string): ReactNode[] {
  return t.split(/(\*\*[^*]+\*\*)/g).map((p, i) => (p.startsWith('**') && p.endsWith('**') ? <strong key={i}>{p.slice(2, -2)}</strong> : p))
}

// Texto da IA em parágrafos e tópicos simples
export function TextoIA({ texto }: { texto: string }) {
  return (
    <div className="grid gap-1.5 text-sm leading-relaxed">
      {texto.split('\n').map((l) => l.trim()).filter(Boolean).map((l, i) => {
        const topico = /^[-*•]\s+/.test(l)
        const t = l.replace(/^[-*•]\s+/, '').replace(/^#+\s*/, '')
        return topico ? <p key={i} className="flex gap-2 pl-1"><span aria-hidden>•</span><span>{linha(t)}</span></p> : <p key={i} className="mt-1 first:mt-0">{linha(t)}</p>
      })}
    </div>
  )
}

// Assistente de IA: manda só os números agregados da tela e mostra a análise
export function AnaliseIA({ recurso, titulo, dados, onTexto }: { recurso: Recurso; titulo: string; dados: unknown; onTexto?: (t: string | null) => void }) {
  const [texto, setTexto] = useState<string | null>(null)
  const [pergunta, setPergunta] = useState('')
  const [erro, setErro] = useState<string | null>(null)
  const [carregando, setCarregando] = useState(false)

  async function pedir(perguntaLivre?: string) {
    setCarregando(true)
    setErro(null)
    const { data, error } = await supabase.functions.invoke('assistente', {
      body: { recurso: perguntaLivre ? 'pergunta' : recurso, titulo, dados, pergunta: perguntaLivre },
    })
    setCarregando(false)
    if (error) {
      const j = await (error as { context?: Response }).context?.json().catch(() => null)
      return setErro(j?.codigo === 'nao_configurado' ? 'O assistente de IA ainda não foi ativado. A chave do serviço de IA precisa ser configurada pelo administrador.' : j?.erro ?? 'Não foi possível falar com o assistente. Tente de novo.')
    }
    setTexto(data.texto)
    onTexto?.(data.texto)
  }

  return (
    <section className="cartao grid gap-3 p-5 sm:p-6 print:hidden" aria-label="Assistente de IA">
      <div className="flex flex-wrap items-center gap-3">
        <span className="grid size-9 place-items-center rounded-full bg-[#e8f2fd] text-primary"><Sparkles className="size-4" /></span>
        <div className="min-w-0 flex-1">
          <h2 className="font-bold">Assistente de IA</h2>
          <p className="text-xs text-muted-foreground">Analisa só os números desta tela, sem dados pessoais de alunos.</p>
        </div>
        <Button onClick={() => pedir()} disabled={carregando}>{carregando ? 'Analisando…' : texto ? 'Analisar de novo' : 'Analisar com IA'}</Button>
      </div>
      <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); if (pergunta.trim().length >= 3) pedir(pergunta.trim()) }}>
        <Input value={pergunta} onChange={(e) => setPergunta(e.target.value)} maxLength={500} placeholder="Ou pergunte sobre estes dados (ex.: qual escola mais piorou?)" aria-label="Pergunta para o assistente" />
        <Button type="submit" variant="outline" disabled={carregando || pergunta.trim().length < 3}>Perguntar</Button>
      </form>
      {erro && <p role="alert" className="text-sm text-[var(--h-1)]">{erro}</p>}
      {texto && (
        <div className="grid gap-2 rounded-2xl bg-muted p-4">
          <TextoIA texto={texto} />
          <p className="text-xs text-muted-foreground">Gerado por IA a partir dos dados agregados. Confira antes de usar em documentos oficiais.</p>
        </div>
      )}
    </section>
  )
}
