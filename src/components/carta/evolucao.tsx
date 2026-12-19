import { CartesianGrid, Line, LineChart, ReferenceLine, XAxis, YAxis } from 'recharts'
import { ChartContainer, ChartTooltip, ChartTooltipContent, type ChartConfig } from '@/components/ui/chart'

const config = {
  meta: { label: 'Meta', color: 'var(--foreground)' },
  resultado: { label: 'Resultado', color: 'var(--h-5)' },
} satisfies ChartConfig

// Curva meta × resultado ao longo dos anos (resultado só onde existe).
export function EvolucaoMeta({ dados, dominio = [40, 100], anoAtual }: {
  dados: { ano: number; meta?: number; resultado?: number }[]
  dominio?: [number, number]
  anoAtual?: number
}) {
  return (
    <ChartContainer config={config} className="aspect-auto h-64 w-full">
      <LineChart data={dados} margin={{ top: 12, right: 12, left: -18, bottom: 0 }}>
        <CartesianGrid vertical={false} strokeDasharray="2 4" />
        <XAxis dataKey="ano" tickLine={false} axisLine={false} tickMargin={8} />
        <YAxis domain={dominio} tickLine={false} axisLine={false} tickCount={5} />
        {anoAtual && <ReferenceLine x={anoAtual} stroke="var(--border)" strokeWidth={2} />}
        <ChartTooltip content={<ChartTooltipContent />} />
        <Line dataKey="meta" type="linear" stroke="var(--color-meta)" strokeWidth={1.5} strokeDasharray="5 4" dot={{ r: 2.5, strokeDasharray: "0", fill: "var(--card)" }} />
        <Line dataKey="resultado" type="monotone" stroke="var(--color-resultado)" strokeWidth={3} dot={{ r: 4, strokeWidth: 0, fill: 'var(--color-resultado)' }} connectNulls={false} />
      </LineChart>
    </ChartContainer>
  )
}
