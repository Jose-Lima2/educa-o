// Escala hipsométrica: cor pela distância até a meta (pontos percentuais).
export const FAIXAS = [
  { ate: -15, cor: 'var(--h-1)', rotulo: 'Muito abaixo' },
  { ate: -7, cor: 'var(--h-2)', rotulo: 'Abaixo' },
  { ate: -2, cor: 'var(--h-3)', rotulo: 'Perto' },
  { ate: 3, cor: 'var(--h-4)', rotulo: 'Na meta' },
  { ate: 10, cor: 'var(--h-5)', rotulo: 'Acima' },
  { ate: Infinity, cor: 'var(--h-6)', rotulo: 'Muito acima' },
] as const

export function faixa(valor: number, meta: number) {
  const d = valor - meta
  return FAIXAS.find((f) => d <= f.ate)!
}

// Texto legível sobre a cor da faixa (faixas claras pedem tinta escura).
export const tintaSobre = (cor: string) => (cor === 'var(--h-6)' || cor === 'var(--h-1)' || cor === 'var(--h-5)' ? 'oklch(0.99 0.005 232)' : 'oklch(0.22 0.04 248)')

// Níveis ordenados do mais baixo ao mais alto usam a mesma escala
export const CORES_NIVEIS = ['var(--h-1)', 'var(--h-2)', 'var(--h-3)', 'var(--h-4)', 'var(--h-5)', 'var(--h-6)']
export function coresNiveis(qtd: number) {
  if (qtd === 4) return ['var(--h-1)', 'var(--h-2)', 'var(--h-4)', 'var(--h-6)']
  return CORES_NIVEIS.slice(0, qtd)
}

export const fmt = (n: number, casas = 1) => n.toLocaleString('pt-BR', { minimumFractionDigits: casas, maximumFractionDigits: casas })
export const fmtInt = (n: number) => n.toLocaleString('pt-BR')
export const fmtData = (iso: string) => new Date(iso + 'T12:00:00').toLocaleDateString('pt-BR', { day: '2-digit', month: 'short' })
