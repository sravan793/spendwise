import { useEffect, useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, Download, FilterX, Plus, Receipt, Search, SearchX } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { EmptyState } from '@/components/ui/EmptyState';
import { Input, Label, Select } from '@/components/ui/Field';
import { PageHeader } from '@/components/ui/PageHeader';
import { ListSkeleton } from '@/components/ui/Skeleton';
import { TransactionRow } from '@/components/transactions/TransactionRow';
import { useQuickAdd } from '@/components/layout/QuickAdd';
import { useDataVersion } from '@/context/DataContext';
import { useToast } from '@/context/ToastContext';
import { useApi } from '@/hooks/useApi';
import { useDebounce } from '@/hooks/useDebounce';
import { useMoney } from '@/hooks/useMoney';
import { cn } from '@/lib/cn';
import { errorMessage } from '@/services/api';
import { categoriesApi, exportApi, transactionsApi } from '@/services/resources';
import type { SortOption, Transaction, TransactionFilters, TxType } from '@/types';

const PAGE_SIZE = 15;
const EMPTY: TransactionFilters = { search: '', type: '', category_id: '', start_date: '', end_date: '', sort: 'date_desc' };

export default function TransactionsPage() {
  const toast = useToast();
  const { fmt } = useMoney();
  const { invalidate } = useDataVersion();
  const { openNew, openEdit } = useQuickAdd();
  const [filters, setFilters] = useState<TransactionFilters>(EMPTY);
  const [page, setPage] = useState(1);
  const [deleting, setDeleting] = useState<Transaction | null>(null);
  const [busy, setBusy] = useState(false);
  const [exporting, setExporting] = useState<'all' | 'filtered' | null>(null);

  const search = useDebounce(filters.search ?? '', 300);
  const invalidRange = Boolean(filters.start_date && filters.end_date && filters.start_date > filters.end_date);
  // An inverted date range is shown as an inline error instead of being sent to the API.
  const effective = useMemo(
    () => ({ ...filters, search, ...(invalidRange ? { start_date: '', end_date: '' } : {}) }),
    [filters, search, invalidRange],
  );
  const key = JSON.stringify(effective);

  useEffect(() => setPage(1), [key]);

  const { data, loading } = useApi(() => transactionsApi.list(effective, page, PAGE_SIZE), [key, page]);
  const { data: categories } = useApi(() => categoriesApi.list(), []);

  const visibleCategories = (categories ?? []).filter((c) => !filters.type || c.type === filters.type);
  const hasFilters = Boolean(filters.search || filters.type || filters.category_id || filters.start_date || filters.end_date);

  const set = <K extends keyof TransactionFilters>(k: K, v: TransactionFilters[K]) => setFilters((f) => ({ ...f, [k]: v }));

  const pageTotals = useMemo(() => {
    const items = data?.items ?? [];
    return {
      income: items.filter((t) => t.type === 'income').reduce((s, t) => s + t.amount, 0),
      expense: items.filter((t) => t.type === 'expense').reduce((s, t) => s + t.amount, 0),
    };
  }, [data]);

  async function confirmDelete() {
    if (!deleting) return;
    setBusy(true);
    try {
      await transactionsApi.remove(deleting.id);
      toast.success('Transaction deleted');
      // step back if we removed the last row of the last page
      if (data && data.items.length === 1 && page > 1) setPage(page - 1);
      invalidate();
      setDeleting(null);
    } catch (e) {
      toast.error(errorMessage(e, 'Could not delete transaction'));
    } finally {
      setBusy(false);
    }
  }

  async function doExport(kind: 'all' | 'filtered') {
    setExporting(kind);
    try {
      await exportApi.transactions(kind === 'all' ? {} : effective);
    } catch (e) {
      toast.error(errorMessage(e, 'Export failed'));
    } finally {
      setExporting(null);
    }
  }

  return (
    <>
      <PageHeader
        title="Transactions"
        subtitle={data ? `${data.total} ${data.total === 1 ? 'transaction' : 'transactions'}${hasFilters ? ' match your filters' : ''}` : 'Loading…'}
        actions={
          <>
            <Button variant="secondary" size="sm" onClick={() => doExport('all')} loading={exporting === 'all'}>
              <Download className="h-3.5 w-3.5" /> Export all
            </Button>
            {hasFilters && (
              <Button variant="secondary" size="sm" onClick={() => doExport('filtered')} loading={exporting === 'filtered'} disabled={invalidRange}>
                <Download className="h-3.5 w-3.5" /> Export filtered
              </Button>
            )}
            <Button size="sm" onClick={() => openNew()}><Plus className="h-3.5 w-3.5" /> New</Button>
          </>
        }
      />

      <Card className="mb-5 p-4">
        <div className="grid grid-cols-2 gap-3 md:grid-cols-6">
          <div className="col-span-2">
            <Label htmlFor="f-search">Search</Label>
            <Input id="f-search" placeholder="Description or category" icon={<Search className="h-4 w-4" />} value={filters.search} maxLength={100} onChange={(e) => set('search', e.target.value)} />
          </div>
          <div>
            <Label htmlFor="f-type">Type</Label>
            <Select id="f-type" value={filters.type} onChange={(e) => setFilters((f) => ({ ...f, type: e.target.value as TxType | '', category_id: '' }))}>
              <option value="">All</option>
              <option value="expense">Expense</option>
              <option value="income">Income</option>
            </Select>
          </div>
          <div>
            <Label htmlFor="f-cat">Category</Label>
            <Select id="f-cat" value={filters.category_id} onChange={(e) => set('category_id', e.target.value ? Number(e.target.value) : '')}>
              <option value="">All</option>
              {visibleCategories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </Select>
          </div>
          <div>
            <Label htmlFor="f-from">From</Label>
            <Input id="f-from" type="date" value={filters.start_date} onChange={(e) => set('start_date', e.target.value)} />
          </div>
          <div>
            <Label htmlFor="f-to">To</Label>
            <Input id="f-to" type="date" value={filters.end_date} onChange={(e) => set('end_date', e.target.value)} className={cn(invalidRange && 'border-danger/60')} />
          </div>
        </div>
        <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-xs text-muted">
            <span>Sort</span>
            <Select value={filters.sort} onChange={(e) => set('sort', e.target.value as SortOption)} className="h-8 w-40 text-xs" aria-label="Sort">
              <option value="date_desc">Newest first</option>
              <option value="date_asc">Oldest first</option>
              <option value="amount_desc">Amount: high to low</option>
              <option value="amount_asc">Amount: low to high</option>
            </Select>
          </div>
          {invalidRange && <p className="text-xs text-danger">“From” must be on or before “To”.</p>}
          {hasFilters && (
            <Button variant="ghost" size="sm" onClick={() => setFilters(EMPTY)}><FilterX className="h-3.5 w-3.5" /> Clear filters</Button>
          )}
        </div>
      </Card>

      <Card className="p-3 md:p-4">
        {loading && !data ? (
          <div className="p-2"><ListSkeleton rows={8} /></div>
        ) : data && data.items.length ? (
          <div className={cn('transition-opacity', loading && 'opacity-60')}>
            <div className="divide-y divide-line/[0.05]">
              {data.items.map((t) => <TransactionRow key={t.id} tx={t} onEdit={openEdit} onDelete={setDeleting} />)}
            </div>
            <div className="mt-3 flex flex-col gap-3 border-t border-line/[0.06] px-2 pt-3 text-xs text-muted sm:flex-row sm:items-center sm:justify-between">
              <span className="num">
                This page: <span className="text-success">+{fmt(pageTotals.income)}</span> · <span className="text-fg">−{fmt(pageTotals.expense)}</span>
              </span>
              <div className="flex items-center gap-2 self-end sm:self-auto">
                <span className="num">Page {data.page} of {data.pages}</span>
                <Button variant="secondary" size="icon" onClick={() => setPage((p) => p - 1)} disabled={page <= 1} aria-label="Previous page">
                  <ChevronLeft className="h-4 w-4" />
                </Button>
                <Button variant="secondary" size="icon" onClick={() => setPage((p) => p + 1)} disabled={page >= data.pages} aria-label="Next page">
                  <ChevronRight className="h-4 w-4" />
                </Button>
              </div>
            </div>
          </div>
        ) : hasFilters ? (
          <EmptyState icon={SearchX} title="No matches" description="Try a different search or clear the filters." action={<Button size="sm" variant="secondary" onClick={() => setFilters(EMPTY)}>Clear filters</Button>} />
        ) : (
          <EmptyState icon={Receipt} title="No transactions yet" description="Record your first income or expense to start tracking." action={<Button size="sm" onClick={() => openNew()}><Plus className="h-3.5 w-3.5" /> Add transaction</Button>} />
        )}
      </Card>

      <ConfirmDialog
        open={Boolean(deleting)}
        title="Delete transaction?"
        message={deleting && <>“{deleting.description || deleting.category.name}” for <span className="font-medium text-fg">{fmt(deleting.amount)}</span> will be permanently removed.</>}
        loading={busy}
        onConfirm={confirmDelete}
        onClose={() => setDeleting(null)}
      />
    </>
  );
}
