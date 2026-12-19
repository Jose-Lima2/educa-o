import { z } from 'zod'

// Valida as variáveis públicas no boot: falha cedo se faltar algo.
// Nunca coloque a service_role aqui — tudo que começa com VITE_ vai para o navegador.
const schema = z.object({
  VITE_SUPABASE_URL: z.url(),
  VITE_SUPABASE_PUBLISHABLE_KEY: z.string().min(20),
})

export const env = schema.parse(import.meta.env)
