import {
  Activity, BookOpenCheck, FileChartColumn, ChartColumnIncreasing, Building2, ClipboardList, Inbox, LibraryBig, CalendarDays, ChartNoAxesCombined, GraduationCap,
  Contact, Crosshair, HandHeart, HeartHandshake, LayoutDashboard, SearchCheck, UserRound, ListChecks, Map, Medal, Megaphone, NotebookPen, School, SquareKanban, Target, Trophy, Users,
} from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import type { Papel, Segmento } from './lib/supabase'

// soSegmento: o diretor só vê o item se a escola dele atende esse segmento
export type ItemNav = { titulo: string; url: string; icone: LucideIcon; filhos?: { titulo: string; url: string }[]; soSegmento?: Segmento }
export type Area = { id: 'dono' | 'rede' | 'anos-iniciais' | 'anos-finais' | 'escola'; titulo: string; subtitulo: string; base: string; itens: ItemNav[]; papeis: Papel[] }

export const AREAS: Area[] = [
  {
    id: 'dono', titulo: 'Plataforma', subtitulo: 'Todos os municípios', base: '/dono', papeis: ['dono'],
    itens: [
      { titulo: 'Visão geral', url: '/dono', icone: LayoutDashboard },
      { titulo: 'Funil de vendas', url: '/dono/funil', icone: SquareKanban },
      { titulo: 'Mapa do Pará', url: '/dono/mapa', icone: Map },
      { titulo: 'Ranking dos municípios', url: '/dono/ranking', icone: Trophy },
      { titulo: 'Municípios e contratos', url: '/dono/municipios', icone: Building2 },
      { titulo: 'Atividade e importações', url: '/dono/atividade', icone: Activity },
    ],
  },
  {
    id: 'rede', titulo: 'Rede municipal', subtitulo: 'Gestão · Infantil ao 9º ano', base: '/rede', papeis: ['dono', 'secretario', 'gerente'],
    itens: [
      { titulo: 'Visão da rede', url: '/rede', icone: Map },
      { titulo: 'Metas e resultados', url: '/rede/metas', icone: Target },
      { titulo: 'Avaliações externas', url: '/rede/avaliacoes', icone: ChartNoAxesCombined },
      { titulo: 'Resultados por escola', url: '/rede/escolas', icone: School },
      { titulo: 'Agenda', url: '/rede/agenda', icone: CalendarDays },
      { titulo: 'Comunicados', url: '/rede/comunicados', icone: Megaphone },
      { titulo: 'Plano de ação', url: '/rede/plano', icone: ListChecks },
      { titulo: 'Contatos', url: '/rede/contatos', icone: Contact },
      { titulo: 'Selo CNCA', url: '/rede/selo', icone: Medal },
      { titulo: 'Equipe e escolas', url: '/rede/equipe', icone: Users },
    ],
  },
  {
    id: 'anos-iniciais', titulo: 'Anos iniciais', subtitulo: 'Coordenação · 1º ao 5º ano', base: '/anos-iniciais', papeis: ['dono', 'secretario', 'gerente', 'coordenador'],
    itens: [
      { titulo: 'Visão geral', url: '/anos-iniciais', icone: LayoutDashboard },
      {
        titulo: 'Alfabetização', url: '/anos-iniciais/alfabetizacao', icone: BookOpenCheck,
        filhos: [
          { titulo: 'ICA · resultados', url: '/anos-iniciais/alfabetizacao/ica' },
          { titulo: 'Sondagem SEA', url: '/anos-iniciais/alfabetizacao/sondagem' },
          { titulo: 'Fluência leitora', url: '/anos-iniciais/alfabetizacao/fluencia' },
        ],
      },
      { titulo: 'Avaliações externas', url: '/anos-iniciais/avaliacoes', icone: ChartNoAxesCombined },
      { titulo: 'Metas e resultados', url: '/anos-iniciais/metas', icone: Target },
      { titulo: 'Agenda', url: '/anos-iniciais/agenda', icone: CalendarDays },
      { titulo: 'Comunicados', url: '/anos-iniciais/comunicados', icone: Megaphone },
      { titulo: 'Plano de ação', url: '/anos-iniciais/plano', icone: ListChecks },
      { titulo: 'Contatos', url: '/anos-iniciais/contatos', icone: Contact },
      { titulo: 'Rotinas semanais', url: '/anos-iniciais/rotinas', icone: NotebookPen },
      { titulo: 'Selo CNCA', url: '/anos-iniciais/selo', icone: Medal },
      { titulo: 'Escolas e acessos', url: '/anos-iniciais/equipe', icone: Users },
      {
        titulo: 'Formações', url: '/anos-iniciais/formacoes', icone: GraduationCap,
        filhos: [
          { titulo: 'Calendário de formações', url: '/anos-iniciais/formacoes/calendario' },
          { titulo: 'Palestrantes', url: '/anos-iniciais/formacoes/palestrantes' },
          { titulo: 'Avaliação das formações', url: '/anos-iniciais/formacoes/avaliacao' },
        ],
      },
    ],
  },
  {
    id: 'anos-finais', titulo: 'Anos finais', subtitulo: 'Coordenação · 6º ao 9º ano', base: '/anos-finais', papeis: ['dono', 'secretario', 'gerente', 'coordenador'],
    itens: [
      { titulo: 'Visão geral', url: '/anos-finais', icone: LayoutDashboard },
      { titulo: 'Escolas', url: '/anos-finais/escolas', icone: School },
      { titulo: 'IDEB e SAEB 2027', url: '/anos-finais/saeb', icone: Crosshair },
      { titulo: 'Alunos e frequência', url: '/anos-finais/alunos', icone: UserRound },
      { titulo: 'Busca ativa', url: '/anos-finais/busca-ativa', icone: SearchCheck },
      { titulo: 'Participação familiar', url: '/anos-finais/familia', icone: HeartHandshake },
      { titulo: 'Inclusão', url: '/anos-finais/inclusao', icone: HandHeart },
      { titulo: 'Rendimento escolar', url: '/anos-finais/rendimento', icone: ChartColumnIncreasing },
      { titulo: 'Relatórios', url: '/anos-finais/relatorios', icone: FileChartColumn },
      { titulo: 'Avaliações externas', url: '/anos-finais/avaliacoes', icone: ChartNoAxesCombined },
      { titulo: 'Indicadores e metas', url: '/anos-finais/metas', icone: Target },
      { titulo: 'Agenda', url: '/anos-finais/agenda', icone: CalendarDays },
      { titulo: 'Comunicados', url: '/anos-finais/comunicados', icone: Megaphone },
      { titulo: 'Solicitações das escolas', url: '/anos-finais/solicitacoes', icone: Inbox },
      { titulo: 'Duplas gestoras', url: '/anos-finais/duplas', icone: ClipboardList },
      { titulo: 'Planejamento unificado', url: '/anos-finais/planejamento', icone: LibraryBig },
      { titulo: 'Plano de ação', url: '/anos-finais/plano', icone: ListChecks },
      { titulo: 'Contatos', url: '/anos-finais/contatos', icone: Contact },
      { titulo: 'Rotinas semanais', url: '/anos-finais/rotinas', icone: NotebookPen },
      { titulo: 'Escolas e acessos', url: '/anos-finais/equipe', icone: Users },
      {
        titulo: 'Formações', url: '/anos-finais/formacoes', icone: GraduationCap,
        filhos: [
          { titulo: 'Calendário de formações', url: '/anos-finais/formacoes/calendario' },
          { titulo: 'Palestrantes', url: '/anos-finais/formacoes/palestrantes' },
        ],
      },
    ],
  },
  {
    id: 'escola', titulo: 'Minha escola', subtitulo: 'Direção escolar', base: '/escola', papeis: ['diretor'],
    itens: [
      { titulo: 'Metas e resultados', url: '/escola', icone: Target },
      { titulo: 'Agenda da rede', url: '/escola/agenda', icone: CalendarDays },
      { titulo: 'Comunicados', url: '/escola/comunicados', icone: Megaphone },
      { titulo: 'Tarefas', url: '/escola/plano', icone: ListChecks },
      { titulo: 'Contatos', url: '/escola/contatos', icone: Contact },
      { titulo: 'Selo CNCA', url: '/escola/selo', icone: Medal },
      { titulo: 'Ficha · 6º ao 9º', url: '/escola/anos-finais', icone: School, soSegmento: 'anos_finais' },
      { titulo: 'Habilidades · SAEB', url: '/escola/saeb', icone: Crosshair, soSegmento: 'anos_finais' },
      { titulo: 'Alunos e frequência', url: '/escola/alunos', icone: UserRound, soSegmento: 'anos_finais' },
      { titulo: 'Busca ativa', url: '/escola/busca-ativa', icone: SearchCheck, soSegmento: 'anos_finais' },
      { titulo: 'Participação familiar', url: '/escola/familia', icone: HeartHandshake, soSegmento: 'anos_finais' },
      { titulo: 'Inclusão', url: '/escola/inclusao', icone: HandHeart, soSegmento: 'anos_finais' },
      { titulo: 'Rendimento escolar', url: '/escola/rendimento', icone: ChartColumnIncreasing, soSegmento: 'anos_finais' },
      { titulo: 'Relatórios', url: '/escola/relatorios', icone: FileChartColumn, soSegmento: 'anos_finais' },
      { titulo: 'Fichas e relatórios', url: '/escola/duplas', icone: ClipboardList, soSegmento: 'anos_finais' },
      { titulo: 'Planejamento da rede', url: '/escola/planejamento', icone: LibraryBig, soSegmento: 'anos_finais' },
      { titulo: 'Solicitações à SEMED', url: '/escola/solicitacoes', icone: Inbox, soSegmento: 'anos_finais' },
    ],
  },
]


const AREA_DO_SEGMENTO: Record<string, Area['id']> = { anos_iniciais: 'anos-iniciais', anos_finais: 'anos-finais' }

export function areasDoPapel(papel: Papel | undefined, segmento?: string, escolaSegmentos: string[] = []) {
  if (!papel) return []
  return AREAS
    .filter((a) => a.papeis.includes(papel) && (papel !== 'coordenador' || a.id === AREA_DO_SEGMENTO[segmento ?? '']))
    .map((a) => papel !== 'diretor' ? a : { ...a, itens: a.itens.filter((i) => !i.soSegmento || escolaSegmentos.includes(i.soSegmento)) })
}
