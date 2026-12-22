import { CartesianGrid, Line, LineChart, XAxis, YAxis } from 'recharts'
import { ChartContainer, ChartTooltip, ChartTooltipContent, type ChartConfig } from '@/components/ui/chart'

const config = { lp: { label: 'Língua Portuguesa', color: 'var(--chart-1)' }, mt: { label: 'Matemática', color: 'var(--chart-2)' } } satisfies ChartConfig

// Média de acerto (%) de cada componente ao longo das avaliações
export function EvolucaoAf({ dados }: { dados: { edicao: string; lp?: number; mt?: number }[] }) {
  return (
    <ChartContainer config={config} className="aspect-auto h-64 w-full">
      <LineChart data={dados} margin={{ top: 12, right: 12, left: -18, bottom: 0 }}>
        <CartesianGrid vertical={false} strokeDasharray="2 4" />
        <XAxis dataKey="edicao" tickLine={false} axisLine={false} tickMargin={8} />
        <YAxis domain={[0, 100]} ticks={[0, 25, 50, 75, 100]} tickLine={false} axisLine={false} unit="%" />
        <ChartTooltip content={<ChartTooltipContent />} />
        <Line dataKey="lp" type="monotone" stroke="var(--color-lp)" strokeWidth={3} dot={{ r: 4, strokeWidth: 0, fill: 'var(--color-lp)' }} connectNulls />
        <Line dataKey="mt" type="monotone" stroke="var(--color-mt)" strokeWidth={3} dot={{ r: 4, strokeWidth: 0, fill: 'var(--color-mt)' }} connectNulls />
      </LineChart>
    </ChartContainer>
  )
}
