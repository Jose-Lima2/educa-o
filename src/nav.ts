import {
  Activity, BookOpenCheck, Building2, CalendarDays, ChartNoAxesCombined, GraduationCap,
  Contact, LayoutDashboard, ListChecks, Map, Medal, Megaphone, NotebookPen, School, SquareKanban, Target, Trophy, Users,
} from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import type { Papel } from './lib/supabase'

export type ItemNav = { titulo: string; url: string; icone: LucideIcon; filhos?: { titulo: string; url: string }[] }
export type Area = { id: 'dono' | 'rede' | 'anos-iniciais' | 'escola'; titulo: string; subtitulo: string; base: string; itens: ItemNav[]; papeis: Papel[] }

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
    id: 'escola', titulo: 'Minha escola', subtitulo: 'Direção escolar', base: '/escola', papeis: ['diretor'],
    itens: [
      { titulo: 'Metas e resultados', url: '/escola', icone: Target },
      { titulo: 'Agenda da rede', url: '/escola/agenda', icone: CalendarDays },
      { titulo: 'Comunicados', url: '/escola/comunicados', icone: Megaphone },
      { titulo: 'Tarefas', url: '/escola/plano', icone: ListChecks },
      { titulo: 'Contatos', url: '/escola/contatos', icone: Contact },
      { titulo: 'Selo CNCA', url: '/escola/selo', icone: Medal },
    ],
  },
]


export function areasDoPapel(papel: Papel | undefined, segmento?: string) {
  if (!papel) return []
  return AREAS.filter((a) => a.papeis.includes(papel) && (papel !== 'coordenador' || (a.id === 'anos-iniciais' && segmento === 'anos_iniciais')))
}
