import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle, ArrowDownRight, ArrowUpRight, Download, PieChart as PieIcon, PiggyBank, Plus, Receipt, Target, Wallet,
} from 'lucide-react';
import { Card, CardHeader } from '@/components/ui/Card';
import { Button, buttonClass } from '@/components/ui/Button';
import { EmptyState } from '@/components/ui/EmptyState';
import { MonthPicker } from '@/components/ui/MonthPicker';
import { PageHeader } from '@/components/ui/PageHeader';
import { ProgressBar } from '@/components/ui/ProgressBar';
import { Skeleton } from '@/components/ui/Skeleton';
import { StatCard } from '@/components/ui/StatCard';
import { CategoryPie, IncomeExpenseChart, TrendChart, WeeklyChart } from '@/components/charts/Charts';
import { CategoryLegend } from '@/components/charts/CategoryLegend';
import { TransactionRow } from '@/components/transactions/TransactionRow';
import { useQuickAdd } from '@/components/layout/QuickAdd';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/context/ToastContext';
import { useApi } from '@/hooks/useApi';
import { useMoney } from '@/hooks/useMoney';
import { currentMonthKey, formatPercent, monthKeyLabel } from '@/lib/format';
import { cn } from '@/lib/cn';
import { errorMessage } from '@/services/api';
import { exportApi, reportsApi } from '@/services/resources';
import type { BudgetStatus } from '@/types';

function greeting() {
  const h = new Date().getHours();
  return h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening';
}

function DashboardSkeleton() {
  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-5">
        {Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-[124px] rounded-2xl" />)}
      </div>
      <div className="grid gap-5 lg:grid-cols-3">
        <Skeleton className="h-[330px] rounded-2xl lg:col-span-2" />
        <Skeleton className="h-[330px] rounded-2xl" />
      </div>
    </div>
  );
}

function BudgetUsage({ budget }: { budget: BudgetStatus | null }) {
  const { fmt } = useMoney();
  if (!budget) {
    return (
      <div className="flex h-full flex-col justify-between gap-4">
        <p className="text-sm text-muted">No overall budget for this month yet.</p>
        <Link to="/budgets" className="text-sm font-medium text-accent hover:underline">Set a monthly budget →</Link>
      </div>
    );
  }
  return (
    <div>
      <div className="flex items-end justify-between">
        <p className="num text-2xl font-semibold tracking-tight">{formatPercent(budget.percent_used, 0)}</p>
        <p className="num text-xs text-muted">{fmt(budget.spent)} of {fmt(budget.amount)}</p>
      </div>
      <ProgressBar percent={budget.percent_used} status={budget.status} className="mt-3" />
      <p className={cn('mt-3 text-xs', budget.status === 'exceeded' ? 'text-danger' : budget.status === 'warning' ? 'text-warning' : 'text-muted')}>
        {budget.status === 'exceeded'
          ? `Over budget by ${fmt(-budget.remaining)}`
          : `${fmt(budget.remaining)} left${budget.status === 'warning' ? ' · getting close' : ''}`}
      </p>
    </div>
  );
}

export default function DashboardPage() {
  const { user } = useAuth();
  const { fmt } = useMoney();
  const toast = useToast();
  const { openNew, openEdit } = useQuickAdd();
  const [month, setMonth] = useState(currentMonthKey());
  const { data, loading, error, reload } = useApi(() => reportsApi.dashboard(month), [month]);
  const [exporting, setExporting] = useState(false);

  async function exportReport() {
    setExporting(true);
    try {
      await exportApi.monthlyReport(month);
    } catch (e) {
      toast.error(errorMessage(e, 'Export failed'));
    } finally {
      setExporting(false);
    }
  }

  const firstName = user?.name.split(' ')[0] ?? '';
  const weekly = data?.weekly;

  return (
    <>
      <PageHeader
        title={`${greeting()}, ${firstName}`}
        subtitle={`Your overview for ${monthKeyLabel(month)}`}
        actions={<MonthPicker value={month} onChange={setMonth} />}
      />

      {/* Quick actions */}
      <div className="mb-6 flex gap-2 overflow-x-auto pb-1 [&>*]:shrink-0">
        <Button size="sm" onClick={() => openNew('expense')}><ArrowDownRight className="h-3.5 w-3.5" /> Add expense</Button>
        <Button size="sm" variant="secondary" onClick={() => openNew('income')}><ArrowUpRight className="h-3.5 w-3.5" /> Add income</Button>
        <Link to="/budgets" className={buttonClass('secondary', 'sm', 'shrink-0')}><Target className="h-3.5 w-3.5" /> Budgets</Link>
        <Button size="sm" variant="secondary" onClick={exportReport} loading={exporting}><Download className="h-3.5 w-3.5" /> Monthly report</Button>
      </div>

      {loading && !data ? (
        <DashboardSkeleton />
      ) : data ? (
        <div className={cn('space-y-5 transition-opacity', loading && 'opacity-60')}>
          {data.budget_alerts.length > 0 && (
            <div className="glass flex items-start gap-3 border-warning/25 bg-warning/[0.06] p-4">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-warning" />
              <div className="text-sm">
                {data.budget_alerts.map((b) => (
                  <p key={b.id}>
                    <span className="font-medium">{b.category?.name ?? 'Overall budget'}</span>{' '}
                    <span className="text-muted">
                      {b.status === 'exceeded' ? `exceeded by ${fmt(-b.remaining)}` : `is at ${b.percent_used.toFixed(0)}%`}
                    </span>
                  </p>
                ))}
              </div>
            </div>
          )}

          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-5">
            <StatCard highlight label="Total balance" value={fmt(data.total_balance)} icon={Wallet} footer="All-time income minus expenses" />
            <StatCard label="Income" value={fmt(data.income)} icon={ArrowUpRight} tone="success" footer={monthKeyLabel(month)} />
            <StatCard label="Expenses" value={fmt(data.expenses)} icon={ArrowDownRight} tone="danger" footer={monthKeyLabel(month)} />
            <StatCard
              label="Savings"
              value={fmt(data.savings)}
              icon={PiggyBank}
              tone="accent2"
              footer={data.savings_rate === null ? 'No income this month' : `${formatPercent(data.savings_rate)} savings rate`}
            />
          </div>

          <div className="grid gap-5 lg:grid-cols-3">
            <Card className="lg:col-span-2">
              <CardHeader title="Income vs expenses" subtitle="Last 6 months" />
              <IncomeExpenseChart data={data.monthly.slice(-6)} />
            </Card>
            <Card>
              <CardHeader title="Monthly budget" subtitle={monthKeyLabel(month)} />
              <BudgetUsage budget={data.overall_budget} />
              <div className="mt-6 border-t border-line/[0.06] pt-5">
                <CardHeader
                  title="This week"
                  subtitle={weekly ? `${fmt(weekly.this_week_total)} spent in the last 7 days` : undefined}
                  action={
                    weekly?.change_percent != null && (
                      <span className={cn('num rounded-md px-1.5 py-0.5 text-[11px] font-medium', weekly.change_percent > 0 ? 'bg-danger/10 text-danger' : 'bg-success/10 text-success')}>
                        {weekly.change_percent > 0 ? '+' : ''}{weekly.change_percent.toFixed(0)}% vs prior week
                      </span>
                    )
                  }
                />
                {weekly && <WeeklyChart data={weekly.days} height={150} />}
              </div>
            </Card>
          </div>

          <div className="grid gap-5 lg:grid-cols-3">
            <Card>
              <CardHeader title="Spending by category" subtitle={monthKeyLabel(month)} />
              {data.category_breakdown.length ? (
                <>
                  <div className="relative">
                    <CategoryPie data={data.category_breakdown} height={200} />
                    <div className="pointer-events-none absolute inset-0 grid place-items-center text-center">
                      <div>
                        <p className="text-[11px] uppercase tracking-wider text-muted">Spent</p>
                        <p className="num text-base font-semibold">{fmt(data.expenses, { compact: true })}</p>
                      </div>
                    </div>
                  </div>
                  <div className="mt-4"><CategoryLegend data={data.category_breakdown} limit={5} /></div>
                </>
              ) : (
                <EmptyState icon={PieIcon} title="No expenses yet" description="Add an expense to see where your money goes." />
              )}
            </Card>
            <Card className="lg:col-span-2">
              <CardHeader title="Monthly trend" subtitle="Expenses and savings over 12 months" />
              <TrendChart data={data.monthly} />
            </Card>
          </div>

          <Card>
            <CardHeader
              title="Recent transactions"
              action={<Link to="/transactions" className="text-xs font-medium text-accent hover:underline">View all</Link>}
            />
            {data.recent_transactions.length ? (
              <div className="-mx-2 divide-y divide-line/[0.05]">
                {data.recent_transactions.map((t) => <TransactionRow key={t.id} tx={t} onEdit={openEdit} />)}
              </div>
            ) : (
              <EmptyState
                icon={Receipt}
                title="No transactions yet"
                description="Your latest income and expenses will show up here."
                action={<Button size="sm" onClick={() => openNew()}><Plus className="h-3.5 w-3.5" /> Add your first</Button>}
              />
            )}
          </Card>
        </div>
      ) : (
        <Card>
          <EmptyState
            icon={AlertTriangle}
            title="Couldn't load your dashboard"
            description={error ?? undefined}
            action={<Button size="sm" variant="secondary" onClick={reload}>Try again</Button>}
          />
        </Card>
      )}
    </>
  );
}
