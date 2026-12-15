import { useMemo, useState } from 'react';
import { BarChart3, Crown, Download, Flame, PiggyBank, Scale, TrendingDown, TrendingUp } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Card, CardHeader } from '@/components/ui/Card';
import { EmptyState } from '@/components/ui/EmptyState';
import { Input, Label } from '@/components/ui/Field';
import { PageHeader } from '@/components/ui/PageHeader';
import { SegmentedControl } from '@/components/ui/SegmentedControl';
import { Skeleton } from '@/components/ui/Skeleton';
import { StatCard } from '@/components/ui/StatCard';
import { CategoryPie, IncomeExpenseChart, SavingsTrendChart } from '@/components/charts/Charts';
import { CategoryIcon } from '@/components/transactions/CategoryIcon';
import { useToast } from '@/context/ToastContext';
import { useApi } from '@/hooks/useApi';
import { useMoney } from '@/hooks/useMoney';
import { cn } from '@/lib/cn';
import { formatDate, formatPercent, toISODate, todayISO } from '@/lib/format';
import { errorMessage } from '@/services/api';
import { exportApi, reportsApi } from '@/services/resources';
import type { CategorySlice } from '@/types';

type Preset = '3m' | '6m' | '12m' | 'ytd' | 'custom';

function presetRange(p: Exclude<Preset, 'custom'>): { start: string; end: string } {
  const now = new Date();
  const end = todayISO();
  if (p === 'ytd') return { start: `${now.getFullYear()}-01-01`, end };
  const months = p === '3m' ? 3 : p === '6m' ? 6 : 12;
  return { start: toISODate(new Date(now.getFullYear(), now.getMonth() - (months - 1), 1)), end };
}

function CategoryBars({ data }: { data: CategorySlice[] }) {
  const { fmt } = useMoney();
  const max = Math.max(...data.map((d) => d.amount), 1);
  return (
    <ul className="space-y-3">
      {data.map((s) => (
        <li key={s.category_id}>
          <div className="mb-1.5 flex items-center justify-between text-sm">
            <span className="flex items-center gap-2"><span className="h-2 w-2 rounded-full" style={{ background: s.color }} />{s.name}</span>
            <span className="num text-xs text-muted">{fmt(s.amount)} · {s.percent.toFixed(1)}%</span>
          </div>
          <div className="h-1.5 overflow-hidden rounded-full bg-line/[0.06]">
            <div className="h-full rounded-full transition-[width] duration-700" style={{ width: `${(s.amount / max) * 100}%`, background: s.color }} />
          </div>
        </li>
      ))}
    </ul>
  );
}

export default function AnalyticsPage() {
  const toast = useToast();
  const { fmt } = useMoney();
  const [preset, setPreset] = useState<Preset>('6m');
  const [custom, setCustom] = useState(presetRange('6m'));
  const range = useMemo(() => (preset === 'custom' ? custom : presetRange(preset)), [preset, custom]);
  const invalid = !range.start || !range.end || range.start > range.end;
  const { data, loading } = useApi(
    () => (invalid ? Promise.resolve(null) : reportsApi.analytics(range.start, range.end)),
    [range.start, range.end, invalid],
  );
  const [exporting, setExporting] = useState(false);

  async function exportRange() {
    setExporting(true);
    try {
      await exportApi.transactions({ start_date: range.start, end_date: range.end });
    } catch (e) {
      toast.error(errorMessage(e, 'Export failed'));
    } finally {
      setExporting(false);
    }
  }

  const empty = data && data.transaction_count === 0;

  return (
    <>
      <PageHeader
        title="Analytics"
        subtitle={data ? `${formatDate(data.start_date)} – ${formatDate(data.end_date)}` : 'Reports for any date range'}
        actions={<Button variant="secondary" size="sm" onClick={exportRange} loading={exporting} disabled={invalid}><Download className="h-3.5 w-3.5" /> Export range</Button>}
      />

      <Card className="mb-5 flex flex-col gap-3 p-4 md:flex-row md:items-end md:justify-between">
        <SegmentedControl<Preset>
          value={preset}
          onChange={(p) => {
            if (p === 'custom' && preset !== 'custom') setCustom(range);
            setPreset(p);
          }}
          options={[
            { value: '3m', label: '3M' },
            { value: '6m', label: '6M' },
            { value: '12m', label: '12M' },
            { value: 'ytd', label: 'YTD' },
            { value: 'custom', label: 'Custom' },
          ]}
        />
        {preset === 'custom' && (
          <div className="flex flex-wrap items-end gap-3">
            <div><Label htmlFor="a-from">From</Label><Input id="a-from" type="date" value={custom.start} onChange={(e) => setCustom((c) => ({ ...c, start: e.target.value }))} /></div>
            <div><Label htmlFor="a-to">To</Label><Input id="a-to" type="date" value={custom.end} onChange={(e) => setCustom((c) => ({ ...c, end: e.target.value }))} /></div>
            {invalid && <p className="pb-2 text-xs text-danger">Pick a valid range.</p>}
          </div>
        )}
      </Card>

      {loading && !data ? (
        <div className="space-y-5">
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-5">{Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-[124px] rounded-2xl" />)}</div>
          <Skeleton className="h-80 rounded-2xl" />
        </div>
      ) : !data ? null : empty ? (
        <Card><EmptyState icon={BarChart3} title="Nothing to analyse yet" description="There are no transactions in this date range." /></Card>
      ) : (
        <div className={cn('space-y-5 transition-opacity', loading && 'opacity-60')}>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-5">
            <StatCard label="Income" value={fmt(data.total_income)} icon={TrendingUp} tone="success" footer={`${data.transaction_count} transactions`} />
            <StatCard label="Expenses" value={fmt(data.total_expense)} icon={TrendingDown} tone="danger" footer={`${fmt(data.average_monthly_expense)} / month avg`} />
            <StatCard highlight label="Net savings" value={fmt(data.net_savings)} icon={PiggyBank} footer={`${formatPercent(data.savings_rate)} savings rate`} />
            <StatCard
              label="Top category"
              value={data.highest_expense_category?.name ?? '—'}
              icon={Crown}
              tone="accent2"
              footer={data.highest_expense_category ? `${fmt(data.highest_expense_category.amount)} · ${data.highest_expense_category.percent.toFixed(1)}% of spend` : 'No expenses'}
            />
          </div>

          <div className="grid gap-5 lg:grid-cols-3">
            <Card className="lg:col-span-2">
              <CardHeader title="Income vs expenses" subtitle="By month" />
              <IncomeExpenseChart data={data.monthly} height={280} />
            </Card>
            <Card>
              <CardHeader title="Largest expense" />
              {data.largest_expense ? (
                <div className="flex items-center gap-3">
                  <CategoryIcon icon={data.largest_expense.category.icon} color={data.largest_expense.category.color} />
                  <div className="min-w-0">
                    <p className="num text-xl font-semibold">{fmt(data.largest_expense.amount)}</p>
                    <p className="truncate text-xs text-muted">{data.largest_expense.description || data.largest_expense.category.name} · {formatDate(data.largest_expense.date)}</p>
                  </div>
                </div>
              ) : <p className="text-sm text-muted">No expenses in range.</p>}
              <div className="mt-6 border-t border-line/[0.06] pt-5">
                <CardHeader title="Income sources" />
                {data.income_by_category.length ? <CategoryBars data={data.income_by_category} /> : <p className="text-sm text-muted">No income in range.</p>}
              </div>
            </Card>
          </div>

          <div className="grid gap-5 lg:grid-cols-5">
            <Card className="lg:col-span-2">
              <CardHeader title="Spending by category" subtitle={`${data.spending_by_category.length} categories`} />
              {data.spending_by_category.length ? (
                <>
                  <CategoryPie data={data.spending_by_category} height={200} />
                  <div className="mt-5"><CategoryBars data={data.spending_by_category} /></div>
                </>
              ) : <EmptyState icon={Flame} title="No spending in range" />}
            </Card>
            <Card className="lg:col-span-3">
              <CardHeader title="Savings trend" subtitle="Monthly and cumulative" />
              <SavingsTrendChart data={data.savings_trend} height={300} />
            </Card>
          </div>

          <Card className="overflow-hidden p-0">
            <div className="p-5 pb-0"><CardHeader title="Monthly report" subtitle="Income, expenses and savings per month" /></div>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[560px] text-sm">
                <thead>
                  <tr className="border-y border-line/[0.06] text-left text-xs uppercase tracking-wider text-muted">
                    <th className="px-5 py-3 font-medium">Month</th>
                    <th className="px-5 py-3 text-right font-medium">Income</th>
                    <th className="px-5 py-3 text-right font-medium">Expenses</th>
                    <th className="px-5 py-3 text-right font-medium">Savings</th>
                    <th className="px-5 py-3 text-right font-medium">Rate</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line/[0.04]">
                  {[...data.savings_trend].reverse().map((s) => {
                    const m = data.monthly.find((x) => x.month === s.month)!;
                    return (
                      <tr key={s.month} className="hover:bg-line/[0.02]">
                        <td className="px-5 py-3 font-medium">{s.label}</td>
                        <td className="num px-5 py-3 text-right text-success">{fmt(m.income)}</td>
                        <td className="num px-5 py-3 text-right">{fmt(m.expense)}</td>
                        <td className={cn('num px-5 py-3 text-right font-medium', s.savings < 0 && 'text-danger')}>{fmt(s.savings)}</td>
                        <td className="num px-5 py-3 text-right text-muted">{formatPercent(s.savings_rate)}</td>
                      </tr>
                    );
                  })}
                </tbody>
                <tfoot>
                  <tr className="border-t border-line/[0.08] font-semibold">
                    <td className="px-5 py-3"><span className="inline-flex items-center gap-1.5"><Scale className="h-3.5 w-3.5 text-muted" /> Total</span></td>
                    <td className="num px-5 py-3 text-right text-success">{fmt(data.total_income)}</td>
                    <td className="num px-5 py-3 text-right">{fmt(data.total_expense)}</td>
                    <td className={cn('num px-5 py-3 text-right', data.net_savings < 0 && 'text-danger')}>{fmt(data.net_savings)}</td>
                    <td className="num px-5 py-3 text-right text-muted">{formatPercent(data.savings_rate)}</td>
                  </tr>
                </tfoot>
              </table>
            </div>
          </Card>
        </div>
      )}
    </>
  );
}
