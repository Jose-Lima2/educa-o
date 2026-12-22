// Convites: cria o acesso de alguém e devolve um link para definir a senha.
// Roda no servidor com a chave secreta (nunca vai para o navegador).
// Regras: dono convida gestão (gerente/secretário); gerente convida coordenação e direção do próprio município;
// coordenador convida a direção das escolas do seu segmento.
import { createClient } from 'npm:@supabase/supabase-js@2'

const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, {
  auth: { persistSession: false, autoRefreshToken: false },
})

// Endereços do site autorizados a receber o link (ex.: http://localhost:5173,https://painel.seudominio.com.br)
const ORIGENS = (Deno.env.get('ORIGENS_PERMITIDAS') ?? 'http://localhost:5173,http://127.0.0.1:5173,http://localhost:5174')
  .split(',').map((o) => o.trim())

const PODE_CONVIDAR: Record<string, string[]> = { dono: ['gerente', 'secretario'], gerente: ['coordenador', 'diretor'], coordenador: ['diretor'] }

Deno.serve(async (req) => {
  const origem = req.headers.get('origin') ?? ''
  const cors = {
    'Access-Control-Allow-Origin': ORIGENS.includes(origem) ? origem : ORIGENS[0]!,
    'Access-Control-Allow-Headers': 'authorization, content-type, apikey, x-client-info',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    Vary: 'Origin',
  }
  const resposta = (corpo: unknown, status = 200) =>
    new Response(JSON.stringify(corpo), { status, headers: { ...cors, 'Content-Type': 'application/json' } })
  const erro = (mensagem: string, status = 400) => resposta({ erro: mensagem }, status)

  if (req.method === 'OPTIONS') return new Response(null, { headers: cors })
  if (req.method !== 'POST') return erro('Método não permitido.', 405)
  if (!ORIGENS.includes(origem)) return erro('Origem não autorizada.', 403)

  // Quem está pedindo? (o token é validado no servidor de autenticação)
  const token = req.headers.get('authorization')?.replace(/^Bearer /i, '') ?? ''
  const { data: auth } = await admin.auth.getUser(token)
  if (!auth.user) return erro('Sessão inválida. Entre de novo.', 401)
  const { data: eu } = await admin.from('membros').select('papel, municipio_id, segmento, municipio:municipios(ativo)').eq('user_id', auth.user.id).maybeSingle()
  if (!eu || !PODE_CONVIDAR[eu.papel]) return erro('Seu perfil não pode convidar pessoas.', 403)
  // Município desativado fica sem acesso, inclusive para convidar
  if (eu.municipio_id && !eu.municipio?.ativo) return erro('O acesso deste município está suspenso.', 403)

  const corpo = await req.json().catch(() => ({}))

  // Coordenador só mexe nas escolas que atendem o segmento dele
  const escolaDoSegmento = async (id: string | null) => {
    if (eu.papel !== 'coordenador') return true
    const { data } = await admin.from('escolas').select('segmentos').eq('id', id ?? '').maybeSingle()
    return !!data?.segmentos?.includes(eu.segmento)
  }

  // Novo link para quem já foi convidado (ex.: o anterior expirou)
  if (corpo.acao === 'novo_link') {
    const { data: alvo } = await admin.from('membros').select('papel, municipio_id, email, escola_id').eq('user_id', String(corpo.user_id)).maybeSingle()
    const noEscopo = alvo && PODE_CONVIDAR[eu.papel]!.includes(alvo.papel) && (eu.papel === 'dono' || alvo.municipio_id === eu.municipio_id)
    if (!noEscopo || !alvo.email || !(await escolaDoSegmento(alvo.escola_id))) return erro('Pessoa não encontrada na sua equipe.', 404)
    // Só para quem ainda não entrou: quem já usa o sistema troca a própria senha (evita assumir a conta de outro)
    const { data: conta } = await admin.auth.admin.getUserById(String(corpo.user_id))
    if (!conta.user || conta.user.last_sign_in_at) return erro('Essa pessoa já criou a senha. Ela mesma pode trocá-la em Configurações.', 409)
    const { data, error } = await admin.auth.admin.generateLink({ type: 'recovery', email: alvo.email })
    if (error) return erro('Não foi possível gerar o link.', 500)
    return resposta({ link: `${origem}/definir-senha?token_hash=${data.properties.hashed_token}&type=recovery` })
  }

  // Convite novo
  const email = String(corpo.email ?? '').trim().toLowerCase()
  const nome = String(corpo.nome ?? '').trim()
  const papel = String(corpo.papel ?? '')
  const municipio_id = eu.papel === 'dono' ? String(corpo.municipio_id ?? '') : eu.municipio_id
  const segmento = papel === 'coordenador' ? String(corpo.segmento ?? '') : null
  const escola_id = papel === 'diretor' ? String(corpo.escola_id ?? '') : null

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || nome.length < 3) return erro('Informe nome completo e um e-mail válido.')
  if (!PODE_CONVIDAR[eu.papel]!.includes(papel)) return erro('Você não pode convidar esse perfil.', 403)
  if (!municipio_id) return erro('Escolha o município.')
  if (papel === 'coordenador' && !['infantil', 'anos_iniciais', 'anos_finais'].includes(segmento!)) return erro('Escolha o segmento.')
  if (papel === 'diretor') {
    const { data: escola } = await admin.from('escolas').select('id').eq('id', escola_id!).eq('municipio_id', municipio_id).maybeSingle()
    if (!escola) return erro('Escolha uma escola do município.')
    if (!(await escolaDoSegmento(escola_id))) return erro('Essa escola não atende o seu segmento.', 403)
  }

  const { data, error } = await admin.auth.admin.generateLink({ type: 'invite', email, options: { data: { nome } } })
  if (error) {
    return erro(error.code === 'email_exists' ? 'Já existe um acesso com esse e-mail.' : 'Não foi possível criar o convite.', error.code === 'email_exists' ? 409 : 500)
  }

  const { error: erroMembro } = await admin.from('membros').insert({ user_id: data.user.id, municipio_id, papel, segmento, escola_id, nome, email })
  if (erroMembro) {
    await admin.auth.admin.deleteUser(data.user.id) // desfaz: sem vínculo não deve sobrar conta
    return erro('Não foi possível vincular o acesso.', 500)
  }
  return resposta({ link: `${origem}/definir-senha?token_hash=${data.properties.hashed_token}&type=invite` })
})
