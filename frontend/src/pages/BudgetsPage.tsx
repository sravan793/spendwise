import { useEffect, useState, type FormEvent } from 'react';
import { AlertTriangle, CopyPlus, Pencil, Plus, Target, Trash2 } from 'lucide-react';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card, CardHeader } from '@/components/ui/Card';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { EmptyState } from '@/components/ui/EmptyState';
import { Label, Select } from '@/components/ui/Field';
import { Modal } from '@/components/ui/Modal';
import { MonthPicker } from '@/components/ui/MonthPicker';
import { PageHeader } from '@/components/ui/PageHeader';
import { ProgressBar } from '@/components/ui/ProgressBar';
import { Skeleton } from '@/components/ui/Skeleton';
import { CategoryIcon } from '@/components/transactions/CategoryIcon';
import { useDataVersion } from '@/context/DataContext';
import { useToast } from '@/context/ToastContext';
import { useApi } from '@/hooks/useApi';
import { useMoney } from '@/hooks/useMoney';
import { cn } from '@/lib/cn';
import { currencySymbol, currentMonthKey, monthKeyLabel, shiftMonthKey } from '@/lib/format';
import { errorMessage } from '@/services/api';
import { budgetsApi, categoriesApi } from '@/services/resources';
import type { BudgetState, BudgetStatus, CategoryWithUsage } from '@/types';

const STATUS: Record<BudgetState, { label: string; tone: 'success' | 'warning' | 'danger' }> = {
  ok: { label: 'On track', tone: 'success' },
  warning: { label: '80%+ used', tone: 'warning' },
  exceeded: { label: 'Exceeded', tone: 'danger' },
};

interface DialogState {
  open: boolean;
  editing: BudgetStatus | null;
  overall: boolean;
}

function BudgetDialog({ state, month, categories, existing, onClose }: { state: DialogState; month: string; categories: CategoryWithUsage[]; existing: BudgetStatus[]; onClose: () => void }) {
  const toast = useToast();
  const { invalidate } = useDataVersion();
  const { currency } = useMoney();
  const [amount, setAmount] = useState('');
  const [categoryId, setCategoryId] = useState<number | ''>('');
  const [saving, setSaving] = useState(false);
  const taken = new Set(existing.map((b) => b.category_id));
  const available = categories.filter((c) => c.type === 'expense' && !taken.has(c.id));

  useEffect(() => {
    if (!state.open) return;
    setAmount(state.editing ? String(state.editing.amount) : '');
    setCategoryId('');
  }, [state]);

  async function submit(e: FormEvent) {
    e.preventDefault();
    const value = Number(amount);
    if (!/^\d+(\.\d{1,2})?$/.test(amount.trim()) || value <= 0) return toast.error('Enter a positive amount (max 2 decimals)');
    if (!state.editing && !state.overall && categoryId === '') return toast.error('Choose a category');
    setSaving(true);
    try {
      if (state.editing) {
        await budgetsApi.update(state.editing.id, value);
        toast.success('Budget updated');
      } else {
        const [y, m] = month.split('-').map(Number);
        await budgetsApi.create({ category_id: state.overall ? null : (categoryId as number), year: y, month: m, amount: value });
        toast.success('Budget created');
      }
      invalidate();
      onClose();
    } catch (err) {
      toast.error(errorMessage(err, 'Could not save budget'));
    } finally {
      setSaving(false);
    }
  }

  const title = state.editing
    ? `Edit ${state.editing.category?.name ?? 'monthly'} budget`
    : state.overall ? 'Set monthly budget' : 'New category budget';

  return (
    <Modal open={state.open} onClose={onClose} title={title}>
      <form onSubmit={submit} className="space-y-4">
        <p className="text-xs text-muted">{monthKeyLabel(month)}</p>
        {!state.editing && !state.overall && (
          <div>
            <Label htmlFor="b-cat">Expense category</Label>
            <Select id="b-cat" value={categoryId} onChange={(e) => setCategoryId(e.target.value ? Number(e.target.value) : '')}>
              <option value="">Choose…</option>
              {available.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </Select>
            {!available.length && <p className="mt-1.5 text-xs text-muted">Every expense category already has a budget this month.</p>}
          </div>
        )}
        <div>
          <Label htmlFor="b-amount">Limit</Label>
          <div className="relative">
            <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 font-medium text-muted">{currencySymbol(currency)}</span>
            <input
              id="b-amount"
              inputMode="decimal"
              value={amount}
              onChange={(e) => setAmount(e.target.value.replace(/[^\d.]/g, ''))}
              placeholder="0.00"
              className="focus-ring num h-12 w-full rounded-xl border border-line/10 bg-line/[0.03] pl-9 pr-4 text-lg font-semibold focus:border-accent/50"
              required
            />
          </div>
        </div>
        <div className="flex justify-end gap-2 pt-2">
          <Button type="button" variant="ghost" onClick={onClose}>Cancel</Button>
          <Button type="submit" loading={saving}>Save</Button>
        </div>
      </form>
    </Modal>
  );
}

function BudgetRow({ b, onEdit, onDelete }: { b: BudgetStatus; onEdit: () => void; onDelete: () => void }) {
  const { fmt } = useMoney();
  const s = STATUS[b.status];
  return (
    <div className="group rounded-xl border border-line/[0.06] bg-line/[0.02] p-4 transition-colors hover:border-line/10">
      <div className="flex items-center gap-3">
        {b.category && <CategoryIcon icon={b.category.icon} color={b.category.color} size="sm" />}
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-medium">{b.category?.name}</p>
          <p className="num text-xs text-muted">{fmt(b.spent)} of {fmt(b.amount)}</p>
        </div>
        <Badge tone={s.tone}>{s.label}</Badge>
        <div className="flex gap-0.5 md:opacity-0 md:transition-opacity md:group-hover:opacity-100 md:group-focus-within:opacity-100">
          <button className="focus-ring rounded-lg p-1.5 text-muted hover:text-fg" onClick={onEdit} aria-label="Edit budget"><Pencil className="h-3.5 w-3.5" /></button>
          <button className="focus-ring rounded-lg p-1.5 text-muted hover:text-danger" onClick={onDelete} aria-label="Delete budget"><Trash2 className="h-3.5 w-3.5" /></button>
        </div>
      </div>
      <ProgressBar percent={b.percent_used} status={b.status} className="mt-3" />
      <div className="mt-2 flex justify-between text-[11px] text-muted">
        <span className="num">{b.percent_used.toFixed(0)}% used</span>
        <span className={cn('num', b.remaining < 0 && 'text-danger')}>{b.remaining < 0 ? `${fmt(-b.remaining)} over` : `${fmt(b.remaining)} left`}</span>
      </div>
    </div>
  );
}

export default function BudgetsPage() {
  const toast = useToast();
  const { fmt } = useMoney();
  const { invalidate } = useDataVersion();
  const [month, setMonth] = useState(currentMonthKey());
  const { data, loading } = useApi(() => budgetsApi.list(month), [month]);
  const { data: categories } = useApi(() => categoriesApi.list('expense'), []);
  const [dialog, setDialog] = useState<DialogState>({ open: false, editing: null, overall: false });
  const [deleting, setDeleting] = useState<BudgetStatus | null>(null);
  const [busy, setBusy] = useState(false);
  const [copying, setCopying] = useState(false);

  const budgets = data ?? [];
  const overall = budgets.find((b) => b.category_id === null) ?? null;
  const perCategory = budgets.filter((b) => b.category_id !== null);
  const alerts = budgets.filter((b) => b.status !== 'ok');

  async function remove() {
    if (!deleting) return;
    setBusy(true);
    try {
      await budgetsApi.remove(deleting.id);
      toast.success('Budget removed');
      invalidate();
      setDeleting(null);
    } catch (e) {
      toast.error(errorMessage(e, 'Could not delete budget'));
    } finally {
      setBusy(false);
    }
  }

  async function copyPrevious() {
    setCopying(true);
    try {
      const prev = shiftMonthKey(month, -1);
      const before = budgets.length;
      const result = await budgetsApi.copy(prev, month);
      const added = result.length - before;
      toast[added > 0 ? 'success' : 'info'](added > 0 ? `Copied ${added} budget(s) from ${monthKeyLabel(prev)}` : `Nothing new to copy from ${monthKeyLabel(prev)}`);
      invalidate();
    } catch (e) {
      toast.error(errorMessage(e, 'Could not copy budgets'));
    } finally {
      setCopying(false);
    }
  }

  return (
    <>
      <PageHeader
        title="Budgets"
        subtitle="Monthly limits for your spending. You'll be warned at 80%."
        actions={
          <>
            <MonthPicker value={month} onChange={setMonth} />
            <Button variant="secondary" size="sm" onClick={copyPrevious} loading={copying}><CopyPlus className="h-3.5 w-3.5" /> Copy last month</Button>
          </>
        }
      />

      {alerts.length > 0 && (
        <div className="glass mb-5 space-y-1.5 border-warning/25 bg-warning/[0.06] p-4 text-sm">
          {alerts.map((b) => (
            <p key={b.id} className="flex items-center gap-2">
              <AlertTriangle className={cn('h-4 w-4 shrink-0', b.status === 'exceeded' ? 'text-danger' : 'text-warning')} />
              <span className="font-medium">{b.category?.name ?? 'Overall budget'}</span>
              <span className="text-muted">{b.status === 'exceeded' ? `exceeded by ${fmt(-b.remaining)}` : `has used ${b.percent_used.toFixed(0)}%`}</span>
            </p>
          ))}
        </div>
      )}

      {loading && !data ? (
        <div className="grid gap-5 lg:grid-cols-3">
          <Skeleton className="h-56 rounded-2xl" />
          <Skeleton className="h-56 rounded-2xl lg:col-span-2" />
        </div>
      ) : (
        <div className="grid gap-5 lg:grid-cols-3">
          <Card className={cn(overall && 'bg-gradient-to-br from-accent/[0.12] via-surface/70 to-accent2/[0.06]')}>
            <CardHeader title="Monthly budget" subtitle="All expenses this month" />
            {overall ? (
              <>
                <p className="num text-3xl font-semibold tracking-tight">{fmt(overall.spent)}</p>
                <p className="num mt-1 text-sm text-muted">of {fmt(overall.amount)}</p>
                <ProgressBar percent={overall.percent_used} status={overall.status} className="mt-5 h-2.5" />
                <div className="mt-2 flex justify-between text-xs text-muted">
                  <span className="num">{overall.percent_used.toFixed(1)}%</span>
                  <span className={cn('num', overall.remaining < 0 && 'text-danger')}>{overall.remaining < 0 ? `${fmt(-overall.remaining)} over` : `${fmt(overall.remaining)} left`}</span>
                </div>
                <div className="mt-6 flex gap-2">
                  <Button size="sm" variant="secondary" onClick={() => setDialog({ open: true, editing: overall, overall: true })}><Pencil className="h-3.5 w-3.5" /> Edit</Button>
                  <Button size="sm" variant="ghost" onClick={() => setDeleting(overall)}><Trash2 className="h-3.5 w-3.5" /> Remove</Button>
                </div>
              </>
            ) : (
              <EmptyState icon={Target} title="No monthly budget" description="Cap your total spending for the month." action={<Button size="sm" onClick={() => setDialog({ open: true, editing: null, overall: true })}>Set budget</Button>} />
            )}
          </Card>

          <Card className="lg:col-span-2">
            <CardHeader
              title="Category budgets"
              subtitle={`${perCategory.length} for ${monthKeyLabel(month)}`}
              action={<Button size="sm" onClick={() => setDialog({ open: true, editing: null, overall: false })}><Plus className="h-3.5 w-3.5" /> Add</Button>}
            />
            {perCategory.length ? (
              <div className="grid gap-3 sm:grid-cols-2">
                {perCategory.map((b) => (
                  <BudgetRow key={b.id} b={b} onEdit={() => setDialog({ open: true, editing: b, overall: false })} onDelete={() => setDeleting(b)} />
                ))}
              </div>
            ) : (
              <EmptyState icon={Target} title="No category budgets" description="Set limits for categories like Food or Shopping to keep them in check." />
            )}
          </Card>
        </div>
      )}

      <BudgetDialog state={dialog} month={month} categories={categories ?? []} existing={budgets} onClose={() => setDialog((d) => ({ ...d, open: false }))} />
      <ConfirmDialog
        open={Boolean(deleting)}
        title="Remove budget?"
        message={`The ${deleting?.category?.name ?? 'monthly'} budget for ${monthKeyLabel(month)} will be removed. Transactions are not affected.`}
        confirmLabel="Remove"
        loading={busy}
        onConfirm={remove}
        onClose={() => setDeleting(null)}
      />
    </>
  );
}
