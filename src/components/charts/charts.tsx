'use client'

import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
  type TooltipContentProps,
} from 'recharts'

const AXIS_TICK = { fontSize: 11.5, fill: 'var(--muted-foreground)' }
const dayFormat = new Intl.DateTimeFormat('en-US', {
  month: 'short',
  day: 'numeric',
  timeZone: 'UTC',
})
const fmtDay = (iso: string) => dayFormat.format(new Date(`${iso}T00:00:00Z`))
const fmtNum = (n: number) => n.toLocaleString('en-US')

function ChartTooltip({ active, payload, label }: Partial<TooltipContentProps<number, string>>) {
  if (!active || !payload?.length) return null
  return (
    <div className="border-border bg-surface shadow-pop rounded-md border px-3 py-2 text-[12.5px]">
      <p className="mb-1 font-medium">{typeof label === 'string' ? fmtDay(label) : label}</p>
      {payload.map((p) => (
        <p key={String(p.dataKey)} className="flex items-center gap-2">
          <span className="size-2 rounded-sm" style={{ background: p.color }} aria-hidden />
          <span className="text-muted-foreground">{p.name}</span>
          <span className="tabular ml-auto font-medium">{fmtNum(Number(p.value))}</span>
        </p>
      ))}
    </div>
  )
}

function Legend({
  series,
}: {
  series: ReadonlyArray<{ key: string; label: string; color: string }>
}) {
  return (
    <ul className="mb-3 flex flex-wrap gap-4 text-[12.5px]" aria-label="Legend">
      {series.map((s) => (
        <li key={s.key} className="text-muted-foreground flex items-center gap-1.5">
          <span className="size-2.5 rounded-sm" style={{ background: s.color }} aria-hidden />
          {s.label}
        </li>
      ))}
    </ul>
  )
}

const DAILY_SERIES = [
  { key: 'received', label: 'Received', color: 'var(--series-1)' },
  { key: 'automated', label: 'Automated', color: 'var(--series-3)' },
] as const

export interface DailyPoint {
  day: string
  received: number
  automated: number
}

export function DailyVolumeChart({ data }: { data: DailyPoint[] }) {
  return (
    <figure>
      <Legend series={DAILY_SERIES} />
      <div className="h-56" aria-hidden>
        <ResponsiveContainer width="100%" height="100%">
          <BarChart
            data={data}
            margin={{ top: 4, right: 4, bottom: 0, left: -20 }}
            barCategoryGap="22%"
            barGap={2}
          >
            <CartesianGrid vertical={false} stroke="var(--chart-grid)" />
            <XAxis
              dataKey="day"
              tickFormatter={fmtDay}
              tickLine={false}
              axisLine={false}
              tick={AXIS_TICK}
              minTickGap={16}
            />
            <YAxis
              allowDecimals={false}
              tickLine={false}
              axisLine={false}
              width={44}
              tick={AXIS_TICK}
            />
            <Tooltip cursor={{ fill: 'var(--surface-muted)' }} content={<ChartTooltip />} />
            {DAILY_SERIES.map((s) => (
              <Bar
                key={s.key}
                dataKey={s.key}
                name={s.label}
                fill={s.color}
                radius={[4, 4, 0, 0]}
                maxBarSize={16}
                animationDuration={700}
              />
            ))}
          </BarChart>
        </ResponsiveContainer>
      </div>
      <table className="sr-only">
        <caption>Emails received and automated per day</caption>
        <thead>
          <tr>
            <th>Day</th>
            <th>Received</th>
            <th>Automated</th>
          </tr>
        </thead>
        <tbody>
          {data.map((d) => (
            <tr key={d.day}>
              <td>{fmtDay(d.day)}</td>
              <td>{d.received}</td>
              <td>{d.automated}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </figure>
  )
}

export function BreakdownBars({
  data,
}: {
  data: Array<{ label: string; value: number; note?: string; color?: string }>
}) {
  const max = Math.max(1, ...data.map((d) => d.value))
  return (
    <ul className="space-y-3">
      {data.map((d) => (
        <li
          key={d.label}
          className="grid grid-cols-[minmax(96px,140px)_1fr_auto] items-center gap-3 text-[13px]"
        >
          <span className="truncate font-medium">{d.label}</span>
          <span className="bg-surface-muted h-2.5 overflow-hidden rounded-full">
            <span
              className="block h-full rounded-full transition-[width] duration-700"
              style={{
                width: `${(d.value / max) * 100}%`,
                background: d.color ?? 'var(--series-1)',
              }}
            />
          </span>
          <span className="tabular text-muted-foreground text-right text-[12.5px]">
            <span className="text-foreground font-medium">{fmtNum(d.value)}</span>
            {d.note ? ` · ${d.note}` : ''}
          </span>
        </li>
      ))}
    </ul>
  )
}
