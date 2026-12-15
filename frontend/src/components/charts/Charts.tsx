import {
  Area, AreaChart, Bar, BarChart, CartesianGrid, Cell, Legend, Line, LineChart, Pie, PieChart,
  ResponsiveContainer, Tooltip, XAxis, YAxis,
} from 'recharts';
import { ChartTooltip } from './ChartTooltip';
import { useChartTheme } from '@/hooks/useChartTheme';
import { useMoney } from '@/hooks/useMoney';
import type { CategorySlice, DayPoint, MonthPoint, SavingsPoint } from '@/types';

function useAxis() {
  const c = useChartTheme();
  const { fmt } = useMoney();
  return {
    c,
    xAxis: { stroke: c.axis, fontSize: 11, tickLine: false, axisLine: false, tickMargin: 8 },
    yAxis: {
      stroke: c.axis, fontSize: 11, tickLine: false, axisLine: false, width: 56,
      tickFormatter: (v: number) => fmt(v, { compact: true }),
    },
  };
}

const shortLabel = (label: string) => label.split(' ')[0];

export function IncomeExpenseChart({ data, height = 260 }: { data: MonthPoint[]; height?: number }) {
  const { c, xAxis, yAxis } = useAxis();
  return (
    <ResponsiveContainer width="100%" height={height}>
      <BarChart data={data} barGap={4} margin={{ top: 8, right: 4, left: 0, bottom: 0 }}>
        <CartesianGrid vertical={false} stroke={c.grid} />
        <XAxis dataKey="label" tickFormatter={shortLabel} {...xAxis} />
        <YAxis {...yAxis} />
        <Tooltip content={<ChartTooltip />} cursor={{ fill: c.cursor }} />
        <Bar dataKey="income" name="income" fill={c.income} radius={[6, 6, 0, 0]} maxBarSize={22} animationDuration={600} />
        <Bar dataKey="expense" name="expense" fill={c.expense} radius={[6, 6, 0, 0]} maxBarSize={22} animationDuration={600} />
      </BarChart>
    </ResponsiveContainer>
  );
}

export function TrendChart({ data, height = 260 }: { data: MonthPoint[]; height?: number }) {
  const { c, xAxis, yAxis } = useAxis();
  return (
    <ResponsiveContainer width="100%" height={height}>
      <AreaChart data={data} margin={{ top: 8, right: 4, left: 0, bottom: 0 }}>
        <defs>
          <linearGradient id="trendExpense" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={c.accent} stopOpacity={0.35} />
            <stop offset="100%" stopColor={c.accent} stopOpacity={0} />
          </linearGradient>
          <linearGradient id="trendSavings" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={c.accent2} stopOpacity={0.25} />
            <stop offset="100%" stopColor={c.accent2} stopOpacity={0} />
          </linearGradient>
        </defs>
        <CartesianGrid vertical={false} stroke={c.grid} />
        <XAxis dataKey="label" tickFormatter={shortLabel} {...xAxis} />
        <YAxis {...yAxis} />
        <Tooltip content={<ChartTooltip />} cursor={{ stroke: c.grid }} />
        <Area type="monotone" dataKey="expense" name="expenses" stroke={c.accent} strokeWidth={2} fill="url(#trendExpense)" animationDuration={700} />
        <Area type="monotone" dataKey="savings" name="savings" stroke={c.accent2} strokeWidth={2} fill="url(#trendSavings)" animationDuration={700} />
      </AreaChart>
    </ResponsiveContainer>
  );
}

export function WeeklyChart({ data, height = 200 }: { data: DayPoint[]; height?: number }) {
  const { c, xAxis, yAxis } = useAxis();
  const max = Math.max(...data.map((d) => d.amount), 0);
  return (
    <ResponsiveContainer width="100%" height={height}>
      <BarChart data={data} margin={{ top: 8, right: 4, left: 0, bottom: 0 }}>
        <CartesianGrid vertical={false} stroke={c.grid} />
        <XAxis dataKey="label" {...xAxis} />
        <YAxis {...yAxis} />
        <Tooltip content={<ChartTooltip />} cursor={{ fill: c.cursor }} />
        <Bar dataKey="amount" name="spent" radius={[6, 6, 6, 6]} maxBarSize={28} animationDuration={600}>
          {data.map((d) => (
            <Cell key={d.date} fill={d.amount === max && max > 0 ? c.accent : c.accent2} fillOpacity={d.amount === max && max > 0 ? 1 : 0.55} />
          ))}
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  );
}

export function CategoryPie({ data, height = 220 }: { data: CategorySlice[]; height?: number }) {
  return (
    <ResponsiveContainer width="100%" height={height}>
      <PieChart>
        <Tooltip content={<ChartTooltip />} />
        <Pie
          data={data}
          dataKey="amount"
          nameKey="name"
          innerRadius="62%"
          outerRadius="92%"
          paddingAngle={2}
          stroke="none"
          cornerRadius={4}
          animationDuration={700}
        >
          {data.map((s) => (
            <Cell key={s.category_id} fill={s.color} />
          ))}
        </Pie>
      </PieChart>
    </ResponsiveContainer>
  );
}

export function SavingsTrendChart({ data, height = 260 }: { data: SavingsPoint[]; height?: number }) {
  const { c, xAxis, yAxis } = useAxis();
  return (
    <ResponsiveContainer width="100%" height={height}>
      <LineChart data={data} margin={{ top: 8, right: 4, left: 0, bottom: 0 }}>
        <CartesianGrid vertical={false} stroke={c.grid} />
        <XAxis dataKey="label" tickFormatter={shortLabel} {...xAxis} />
        <YAxis {...yAxis} />
        <Tooltip content={<ChartTooltip />} cursor={{ stroke: c.grid }} />
        <Legend iconType="circle" iconSize={8} wrapperStyle={{ fontSize: 12, color: c.axis }} />
        <Line type="monotone" dataKey="savings" name="monthly savings" stroke={c.accent2} strokeWidth={2} dot={{ r: 3 }} animationDuration={700} />
        <Line type="monotone" dataKey="cumulative" name="cumulative" stroke={c.accent} strokeWidth={2.5} dot={false} animationDuration={700} />
      </LineChart>
    </ResponsiveContainer>
  );
}
