import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import { CalendarDays, ChevronLeft, ChevronRight, ChevronsUpDown, LogOut, MapPin, Settings, ShieldCheck } from 'lucide-react'
import { useLocation, useNavigate, useOutlet, Link } from 'react-router'
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'
import {
  Sidebar, SidebarContent, SidebarFooter, SidebarGroup, SidebarGroupLabel, SidebarHeader, SidebarInset, SidebarMenu,
  SidebarMenuButton, SidebarMenuItem, SidebarMenuSub, SidebarMenuSubButton, SidebarMenuSubItem, SidebarProvider, SidebarTrigger, useSidebar,
} from '@/components/ui/sidebar'
import { TooltipProvider } from '@/components/ui/tooltip'
import { escolherMunicipio, useMunicipio } from '@/lib/dados'
import { useClientes } from '@/lib/dono'
import { Seletor } from './campo'
import { Marca } from './marca'
import { useMeuNome, useSessao } from '@/lib/sessao'
import { supabase } from '@/lib/supabase'
import { cn } from '@/lib/utils'
import { areasDoPapel, type Area } from '@/nav'

const NOME_PAPEL = { dono: 'Dono da plataforma', secretario: 'Secretário(a) de Educação', gerente: 'Gerente de Ensino', coordenador: 'Coordenação', diretor: 'Direção escolar' } as const

export function Shell() {
  const { pathname } = useLocation()
  const outlet = useOutlet()
  const reduzir = useReducedMotion()
  const { sessao, claims } = useSessao()
  const areas = areasDoPapel(claims?.papel, claims?.segmento, claims?.escolaSegmentos)
  const area = areas.find((a) => pathname.startsWith(a.base) && a.base !== '/dono') ?? areas.find((a) => pathname.startsWith(a.base)) ?? areas[0]
  const atual = pathname === '/configuracoes' ? 'Configurações' : area ? achar(area, pathname) : undefined
  const municipio = useMunicipio()

  const meuNome = useMeuNome(sessao?.user.id)
  const iniciais = (meuNome ?? sessao?.user.email ?? '?').split(/\s+/).map((p) => p[0]).join('').slice(0, 2).toUpperCase()

  return (
    <TooltipProvider delayDuration={150}>
      <SidebarProvider>
        <Sidebar variant="floating" collapsible="icon" className="p-3 pr-0">
          <SidebarHeader className="gap-3 p-3 pb-1">
            <CabecaBarra />
            {area && <SeletorArea areas={areas} area={area} />}
          </SidebarHeader>

          <SidebarContent className="px-1">
            {area && (
              <SidebarGroup>
                <SidebarGroupLabel className="gap-3 text-[0.625rem] font-bold tracking-[0.14em] text-sidebar-foreground/55 uppercase after:h-px after:flex-1 after:bg-sidebar-border">Menu</SidebarGroupLabel>
                <SidebarMenu className="gap-1">
                  {area.itens.map((item) =>
                    item.filhos ? (
                      <Collapsible key={item.url} asChild defaultOpen={pathname.startsWith(item.url)} className="group/secao">
                        <SidebarMenuItem>
                          <CollapsibleTrigger asChild>
                            <SidebarMenuButton tooltip={item.titulo} isActive={pathname.startsWith(item.url)} className="h-10 px-3.5">
                              <item.icone />
                              <span>{item.titulo}</span>
                              <ChevronRight className="ml-auto transition-transform duration-200 group-data-[state=open]/secao:rotate-90" />
                            </SidebarMenuButton>
                          </CollapsibleTrigger>
                          <CollapsibleContent className="overflow-hidden data-[state=closed]:animate-collapsible-up data-[state=open]:animate-collapsible-down">
                            <SidebarMenuSub className="border-sidebar-border">
                              {item.filhos.map((f) => (
                                <SidebarMenuSubItem key={f.url}>
                                  <SidebarMenuSubButton asChild isActive={pathname === f.url}>
                                    <Link to={f.url}>{f.titulo}</Link>
                                  </SidebarMenuSubButton>
                                </SidebarMenuSubItem>
                              ))}
                            </SidebarMenuSub>
                          </CollapsibleContent>
                        </SidebarMenuItem>
                      </Collapsible>
                    ) : (
                      <SidebarMenuItem key={item.url}>
                        <SidebarMenuButton asChild tooltip={item.titulo} isActive={pathname === item.url} className="h-10 px-3.5">
                          <Link to={item.url}>
                            <item.icone />
                            <span>{item.titulo}</span>
                          </Link>
                        </SidebarMenuButton>
                      </SidebarMenuItem>
                    ),
                  )}
                </SidebarMenu>
              </SidebarGroup>
            )}
          </SidebarContent>

          <SidebarFooter className="p-3">
            <div className="flex items-center gap-2.5 rounded-[18px] bg-white/[0.04] p-2 ring-1 ring-white/[0.06] group-data-[collapsible=icon]:bg-transparent group-data-[collapsible=icon]:p-0 group-data-[collapsible=icon]:ring-0">
              <span className="grid size-9 shrink-0 place-items-center rounded-full bg-primary text-xs font-bold text-white">{iniciais}</span>
              <div className="min-w-0 flex-1 group-data-[collapsible=icon]:hidden">
                <p className="truncate text-sm font-semibold text-white">{meuNome ?? sessao?.user.email?.split('@')[0]}</p>
                <p className="truncate text-xs text-sidebar-foreground/60">{claims?.papel ? NOME_PAPEL[claims.papel] : 'Sem vínculo'}</p>
              </div>
              <Link
                to="/configuracoes"
                aria-label="Configurações"
                className={cn('grid size-8 shrink-0 place-items-center rounded-full text-sidebar-foreground transition-colors hover:bg-white/10 hover:text-white group-data-[collapsible=icon]:hidden', pathname === '/configuracoes' && 'bg-white text-[#1d1d1f] hover:bg-white hover:text-[#1d1d1f]')}
              >
                <Settings className="size-4" />
              </Link>
              <button
                type="button"
                aria-label="Sair"
                onClick={() => supabase.auth.signOut().then(() => { localStorage.removeItem('municipio-foco'); location.assign('/login') })}
                className="grid size-8 shrink-0 place-items-center rounded-full text-sidebar-foreground transition-colors hover:bg-white/10 hover:text-white group-data-[collapsible=icon]:hidden"
              >
                <LogOut className="size-4" />
              </button>
            </div>
          </SidebarFooter>
        </Sidebar>

        <SidebarInset className="min-h-svh min-w-0 bg-background">
          <header className="sticky top-0 z-10 flex min-h-16 items-center gap-3 bg-background/80 px-4 py-3 backdrop-blur-xl backdrop-saturate-150 sm:px-6 lg:px-8">
            <SidebarTrigger className="-ml-1 size-9 rounded-full bg-card shadow-[0_0_0_1px_rgb(0_0_0/.06)] md:hidden" />
            <div className="min-w-0">
              <p className="truncate text-[0.95rem] font-semibold tracking-[-0.01em]">{atual ?? area?.titulo}</p>
              <p className="hidden items-center gap-1.5 text-xs text-muted-foreground sm:flex">
                <CalendarDays className="size-3.5" />
                {new Date().toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' }).replace(/^./, (c) => c.toUpperCase())}
              </p>
            </div>
            <div className="ml-auto flex min-w-0 items-center gap-2">
              {claims?.papel === 'dono' && area?.id !== 'dono' ? (
                <SeletorMunicipio atual={municipio.data?.id} />
              ) : municipio.data && area?.id !== 'dono' && (
                <span className="hidden h-9 items-center gap-2 rounded-full bg-card px-4 text-sm font-medium shadow-[0_0_0_1px_rgb(0_0_0/.06),0_1px_2px_rgb(0_0_0/.05)] md:inline-flex">
                  <MapPin className="size-3.5 text-primary" />{municipio.data.nome} · {municipio.data.uf}
                </span>
              )}
              {claims?.papel === 'dono' && (
                <span className="hidden h-9 items-center gap-1.5 rounded-full bg-[#e8f2fd] px-3.5 text-xs font-semibold text-primary lg:inline-flex">
                  <ShieldCheck className="size-3.5" /> Acesso do dono
                </span>
              )}
            </div>
          </header>

          <AnimatePresence mode="wait" initial={false}>
            <motion.main
              key={pathname}
              initial={reduzir ? false : { opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={reduzir ? undefined : { opacity: 0, y: -4, transition: { duration: 0.12 } }}
              transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
              className="mx-auto w-full max-w-[1400px] px-4 pt-4 pb-10 sm:px-6 lg:px-8"
            >
              {outlet}
            </motion.main>
          </AnimatePresence>
        </SidebarInset>
      </SidebarProvider>
    </TooltipProvider>
  )
}

// Topo da barra: marca num bloco branco e o botão de recolher (recolhida, a marca reabre)
function CabecaBarra() {
  const { toggleSidebar, state } = useSidebar()
  const recolhida = state === 'collapsed'
  return (
    <div className="flex items-center gap-2">
      <button
        type="button"
        onClick={recolhida ? toggleSidebar : undefined}
        aria-label={recolhida ? 'Abrir menu' : undefined}
        tabIndex={recolhida ? 0 : -1}
        className="flex h-12 min-w-0 flex-1 items-center gap-2.5 rounded-[18px] bg-white px-4 text-primary group-data-[collapsible=icon]:size-8 group-data-[collapsible=icon]:flex-none group-data-[collapsible=icon]:justify-center group-data-[collapsible=icon]:rounded-xl group-data-[collapsible=icon]:px-0"
      >
        <Marca className="size-6 shrink-0 group-data-[collapsible=icon]:size-5" />
        <span className="truncate text-[0.95rem] font-bold tracking-[-0.02em] text-[#1d1d1f] group-data-[collapsible=icon]:hidden">Painel da Rede</span>
      </button>
      <button type="button" onClick={toggleSidebar} aria-label="Recolher menu" className="hidden size-8 shrink-0 place-items-center rounded-full text-sidebar-foreground transition-colors hover:bg-white/10 hover:text-white md:grid group-data-[collapsible=icon]:hidden">
        <ChevronLeft className="size-4" />
      </button>
    </div>
  )
}

function achar(area: Area, pathname: string) {
  for (const i of area.itens) {
    const f = i.filhos?.find((x) => x.url === pathname)
    if (f) return `${i.titulo} · ${f.titulo}`
    if (i.url === pathname) return i.titulo
  }
}

// Troca de área (o dono vê as três; os demais papéis, só as suas)
function SeletorArea({ areas, area }: { areas: Area[]; area: Area }) {
  const navigate = useNavigate()
  if (areas.length < 2) return null
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <SidebarMenuButton size="lg" className="h-auto rounded-[18px]! bg-white/[0.06] p-2.5 ring-1 ring-white/[0.08] hover:bg-white/10 group-data-[collapsible=icon]:hidden">
          <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-primary text-white [&_svg]:size-5"><IconeArea area={area} /></span>
          <div className="grid min-w-0 flex-1 text-left leading-tight">
            <span className="truncate text-[0.625rem] font-bold tracking-[0.12em] text-sidebar-primary uppercase">Área</span>
            <span className="truncate text-sm font-semibold text-white">{area.titulo}</span>
            <span className="truncate text-xs text-sidebar-foreground/60">{area.subtitulo}</span>
          </div>
          <ChevronsUpDown className="ml-auto size-4" />
        </SidebarMenuButton>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="w-60">
        <DropdownMenuLabel className="text-xs text-muted-foreground">Trocar de área</DropdownMenuLabel>
        <DropdownMenuSeparator />
        {areas.map((a) => (
          <DropdownMenuItem key={a.id} onSelect={() => navigate(a.base)}>
            <div>
              <p className="font-medium">{a.titulo}</p>
              <p className="text-xs text-muted-foreground">{a.subtitulo}</p>
            </div>
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

// Dono: escolhe qual rede está vendo nas áreas da rede e dos anos iniciais
function SeletorMunicipio({ atual }: { atual?: string }) {
  const clientes = useClientes()
  if (!clientes.data?.length) return null
  return (
    <Seletor aria-label="Município em foco" value={atual ?? ''} onChange={(e) => escolherMunicipio(e.target.value)} className="h-9 w-40 rounded-full border-0 bg-card px-4 shadow-[0_0_0_1px_rgb(0_0_0/.06),0_1px_2px_rgb(0_0_0/.05)] sm:w-56">
      {clientes.data.map((c) => <option key={c.id} value={c.id}>{c.nome} · {c.uf}</option>)}
    </Seletor>
  )
}

function IconeArea({ area }: { area: Area }) {
  const Icone = area.itens[0]?.icone
  return Icone ? <Icone /> : null
}

