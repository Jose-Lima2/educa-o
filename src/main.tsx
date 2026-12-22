import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { createBrowserRouter, redirect, RouterProvider } from 'react-router'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import './index.css'
import { Shell } from './components/carta/shell'
import { lerClaims, supabase } from './lib/supabase'
import { areasDoPapel } from './nav'
import { DefinirSenha } from './routes/definir-senha'
import { Login } from './routes/login'

const queryClient = new QueryClient({ defaultOptions: { queries: { staleTime: 60_000 } } })

// Guarda de rota: sem sessão, vai para o login. (A segurança real é o RLS no banco.)
async function exigirSessao() {
  const { data } = await supabase.auth.getSession()
  if (!data.session) throw redirect('/login')
  return null
}

// "/" leva cada papel à sua área inicial
async function inicioDoPapel() {
  const { data } = await supabase.auth.getSession()
  if (!data.session) return redirect('/login')
  const c = lerClaims(data.session.access_token)
  const area = areasDoPapel(c.papel, c.segmento, c.escolaSegmentos)[0]
  return redirect(area ? area.base : '/sem-acesso')
}

// Cada página vira um pedaço separado do bundle (carrega sob demanda)
const pagina = <P extends object>(carregar: () => Promise<{ default: React.ComponentType<P> }>, props?: P) => async () => {
  const Pagina = (await carregar()).default
  return { Component: () => <Pagina {...(props ?? ({} as P))} /> }
}

const router = createBrowserRouter([
  { path: '/login', element: <Login /> },
  { path: '/definir-senha', element: <DefinirSenha /> },
  { path: '/', loader: inicioDoPapel },
  { path: '/sem-acesso', lazy: pagina(() => import('./routes/sem-acesso')) },
  {
    loader: exigirSessao,
    element: <Shell />,
    children: [
      { path: '/dono', lazy: pagina(() => import('./routes/paginas/dono')) },
      { path: '/dono/municipios', lazy: pagina(() => import('./routes/paginas/municipios')) },
      { path: '/dono/funil', lazy: pagina(() => import('./routes/paginas/dono-funil')) },
      { path: '/dono/mapa', lazy: pagina(() => import('./routes/paginas/dono-mapa')) },
      { path: '/dono/ranking', lazy: pagina(() => import('./routes/paginas/dono-ranking')) },
      { path: '/dono/atividade', lazy: pagina(() => import('./routes/paginas/dono-atividade')) },
      { path: '/rede', lazy: pagina(() => import('./routes/paginas/rede-visao')) },
      { path: '/rede/metas', lazy: pagina(() => import('./routes/paginas/metas')) },
      { path: '/rede/avaliacoes', lazy: pagina(() => import('./routes/paginas/avaliacoes')) },
      { path: '/rede/escolas', lazy: pagina(() => import('./routes/paginas/escolas')) },
      { path: '/rede/agenda', lazy: pagina(() => import('./routes/paginas/agenda')) },
      { path: '/rede/selo', lazy: pagina(() => import('./routes/paginas/selo')) },
      { path: '/rede/equipe', lazy: pagina(() => import('./routes/paginas/equipe')) },
      { path: '/anos-iniciais', lazy: pagina(() => import('./routes/paginas/ai-visao')) },
      { path: '/anos-iniciais/alfabetizacao/ica', lazy: pagina(() => import('./routes/paginas/ica')) },
      { path: '/anos-iniciais/alfabetizacao/sondagem', lazy: pagina(() => import('./routes/paginas/sondagem')) },
      { path: '/anos-iniciais/alfabetizacao/fluencia', lazy: pagina(() => import('./routes/paginas/fluencia')) },
      { path: '/anos-iniciais/avaliacoes', lazy: pagina(() => import('./routes/paginas/avaliacoes')) },
      { path: '/anos-iniciais/metas', lazy: pagina(() => import('./routes/paginas/metas-coordenacao'), { segmento: 'anos_iniciais' as const }) },
      { path: '/anos-iniciais/agenda', lazy: pagina(() => import('./routes/paginas/agenda'), { segmento: 'anos_iniciais' as const }) },
      { path: '/anos-iniciais/rotinas', lazy: pagina(() => import('./routes/paginas/rotinas')) },
      { path: '/anos-iniciais/formacoes/calendario', lazy: pagina(() => import('./routes/paginas/agenda'), { segmento: 'anos_iniciais' as const, soFormacoes: true }) },
      { path: '/anos-iniciais/formacoes/palestrantes', lazy: pagina(() => import('./routes/paginas/palestrantes'), { segmento: 'anos_iniciais' as const }) },
      { path: '/anos-iniciais/formacoes/avaliacao', lazy: pagina(() => import('./routes/paginas/formacoes-avaliacao')) },
      { path: '/escola', lazy: pagina(() => import('./routes/paginas/metas-coordenacao')) },
      { path: '/escola/agenda', lazy: pagina(() => import('./routes/paginas/agenda')) },
      { path: '/rede/comunicados', lazy: pagina(() => import('./routes/paginas/comunicados')) },
      { path: '/rede/plano', lazy: pagina(() => import('./routes/paginas/plano')) },
      { path: '/rede/contatos', lazy: pagina(() => import('./routes/paginas/contatos')) },
      { path: '/anos-iniciais/comunicados', lazy: pagina(() => import('./routes/paginas/comunicados')) },
      { path: '/anos-iniciais/plano', lazy: pagina(() => import('./routes/paginas/plano')) },
      { path: '/anos-iniciais/contatos', lazy: pagina(() => import('./routes/paginas/contatos')) },
      { path: '/escola/comunicados', lazy: pagina(() => import('./routes/paginas/comunicados')) },
      { path: '/escola/plano', lazy: pagina(() => import('./routes/paginas/plano')) },
      { path: '/escola/contatos', lazy: pagina(() => import('./routes/paginas/contatos')) },
      { path: '/anos-iniciais/equipe', lazy: pagina(() => import('./routes/paginas/equipe')) },
      { path: '/anos-iniciais/selo', lazy: pagina(() => import('./routes/paginas/selo')) },
      { path: '/escola/selo', lazy: pagina(() => import('./routes/paginas/selo')) },
      { path: '/anos-finais', lazy: pagina(() => import('./routes/paginas/af-visao')) },
      { path: '/anos-finais/escolas', lazy: pagina(() => import('./routes/paginas/af-escolas')) },
      { path: '/anos-finais/escolas/:id', lazy: pagina(() => import('./routes/paginas/af-escola')) },
      { path: '/anos-finais/saeb', lazy: pagina(() => import('./routes/paginas/af-saeb')) },
      { path: '/anos-finais/avaliacoes', lazy: pagina(() => import('./routes/paginas/avaliacoes'), { etapa: 9 }) },
      { path: '/anos-finais/metas', lazy: pagina(() => import('./routes/paginas/metas-coordenacao'), { segmento: 'anos_finais' as const }) },
      { path: '/anos-finais/agenda', lazy: pagina(() => import('./routes/paginas/agenda'), { segmento: 'anos_finais' as const }) },
      { path: '/anos-finais/comunicados', lazy: pagina(() => import('./routes/paginas/comunicados')) },
      { path: '/anos-finais/plano', lazy: pagina(() => import('./routes/paginas/plano')) },
      { path: '/anos-finais/contatos', lazy: pagina(() => import('./routes/paginas/contatos')) },
      { path: '/anos-finais/rotinas', lazy: pagina(() => import('./routes/paginas/rotinas'), { segmento: 'anos_finais' as const }) },
      { path: '/anos-finais/equipe', lazy: pagina(() => import('./routes/paginas/equipe')) },
      { path: '/anos-finais/formacoes/calendario', lazy: pagina(() => import('./routes/paginas/agenda'), { segmento: 'anos_finais' as const, soFormacoes: true }) },
      { path: '/anos-finais/formacoes/palestrantes', lazy: pagina(() => import('./routes/paginas/palestrantes'), { segmento: 'anos_finais' as const }) },
      { path: '/anos-finais/alunos', lazy: pagina(() => import('./routes/paginas/af-alunos')) },
      { path: '/anos-finais/busca-ativa', lazy: pagina(() => import('./routes/paginas/af-busca-ativa')) },
      { path: '/anos-finais/familia', lazy: pagina(() => import('./routes/paginas/af-familia')) },
      { path: '/anos-finais/inclusao', lazy: pagina(() => import('./routes/paginas/af-inclusao')) },
      { path: '/escola/alunos', lazy: pagina(() => import('./routes/paginas/af-alunos')) },
      { path: '/escola/busca-ativa', lazy: pagina(() => import('./routes/paginas/af-busca-ativa')) },
      { path: '/escola/familia', lazy: pagina(() => import('./routes/paginas/af-familia')) },
      { path: '/escola/inclusao', lazy: pagina(() => import('./routes/paginas/af-inclusao')) },
      { path: '/anos-finais/duplas', lazy: pagina(() => import('./routes/paginas/af-duplas')) },
      { path: '/anos-finais/planejamento', lazy: pagina(() => import('./routes/paginas/af-planejamento')) },
      { path: '/anos-finais/solicitacoes', lazy: pagina(() => import('./routes/paginas/af-solicitacoes')) },
      { path: '/escola/duplas', lazy: pagina(() => import('./routes/paginas/af-duplas')) },
      { path: '/escola/planejamento', lazy: pagina(() => import('./routes/paginas/af-planejamento')) },
      { path: '/escola/solicitacoes', lazy: pagina(() => import('./routes/paginas/af-solicitacoes')) },
      { path: '/anos-finais/rendimento', lazy: pagina(() => import('./routes/paginas/af-rendimento')) },
      { path: '/escola/rendimento', lazy: pagina(() => import('./routes/paginas/af-rendimento')) },
      { path: '/anos-finais/relatorios', lazy: pagina(() => import('./routes/paginas/af-relatorios')) },
      { path: '/escola/relatorios', lazy: pagina(() => import('./routes/paginas/af-relatorios')) },
      { path: '/escola/anos-finais', lazy: pagina(() => import('./routes/paginas/af-escola')) },
      { path: '/escola/saeb', lazy: pagina(() => import('./routes/paginas/af-saeb')) },
      { path: '/configuracoes', lazy: pagina(() => import('./routes/paginas/configuracoes')) },
    ],
  },
  { path: '*', loader: () => redirect('/') },
])

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={router} />
    </QueryClientProvider>
  </StrictMode>,
)
