import { useEffect, useState, type FormEvent } from 'react';
import { Pencil, Plus, Shapes, Trash2 } from 'lucide-react';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card, CardHeader } from '@/components/ui/Card';
import { EmptyState } from '@/components/ui/EmptyState';
import { Input, Label, Select } from '@/components/ui/Field';
import { Modal } from '@/components/ui/Modal';
import { PageHeader } from '@/components/ui/PageHeader';
import { SegmentedControl } from '@/components/ui/SegmentedControl';
import { ListSkeleton } from '@/components/ui/Skeleton';
import { CategoryIcon } from '@/components/transactions/CategoryIcon';
import { useDataVersion } from '@/context/DataContext';
import { useToast } from '@/context/ToastContext';
import { useApi } from '@/hooks/useApi';
import { cn } from '@/lib/cn';
import { CATEGORY_COLORS, CATEGORY_ICONS } from '@/lib/icons';
import { errorMessage } from '@/services/api';
import { categoriesApi } from '@/services/resources';
import type { CategoryWithUsage, TxType } from '@/types';

function CategoryDialog({ open, onClose, editing, defaultType }: { open: boolean; onClose: () => void; editing: CategoryWithUsage | null; defaultType: TxType }) {
  const toast = useToast();
  const { invalidate } = useDataVersion();
  const [name, setName] = useState('');
  const [type, setType] = useState<TxType>(defaultType);
  const [color, setColor] = useState(CATEGORY_COLORS[0]);
  const [icon, setIcon] = useState('tag');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setName(editing?.name ?? '');
    setType(editing?.type ?? defaultType);
    setColor(editing?.color ?? CATEGORY_COLORS[0]);
    setIcon(editing?.icon ?? 'tag');
  }, [open, editing, defaultType]);

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!name.trim()) return toast.error('Name is required');
    setSaving(true);
    try {
      if (editing) {
        await categoriesApi.update(editing.id, { name: name.trim(), color, icon });
        toast.success('Category updated');
      } else {
        await categoriesApi.create({ name: name.trim(), type, color, icon });
        toast.success('Category created');
      }
      invalidate();
      onClose();
    } catch (err) {
      toast.error(errorMessage(err, 'Could not save category'));
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal open={open} onClose={onClose} title={editing ? 'Edit category' : 'New category'}>
      <form onSubmit={submit} className="space-y-4">
        {!editing && (
          <SegmentedControl className="w-full" value={type} onChange={setType} options={[{ value: 'expense', label: 'Expense' }, { value: 'income', label: 'Income' }]} />
        )}
        <div className="flex items-end gap-3">
          <CategoryIcon icon={icon} color={color} />
          <div className="flex-1">
            <Label htmlFor="cat-name">Name</Label>
            <Input id="cat-name" maxLength={50} value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Coffee" required />
          </div>
        </div>
        <div>
          <Label>Color</Label>
          <div className="flex flex-wrap gap-2">
            {CATEGORY_COLORS.map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => setColor(c)}
                className={cn('focus-ring h-7 w-7 rounded-full transition-transform hover:scale-110', color === c && 'ring-2 ring-fg/70 ring-offset-2 ring-offset-elevated')}
                style={{ background: c }}
                aria-label={`Color ${c}`}
              />
            ))}
          </div>
        </div>
        <div>
          <Label>Icon</Label>
          <div className="grid grid-cols-8 gap-1.5">
            {Object.entries(CATEGORY_ICONS).map(([key, Icon]) => (
              <button
                key={key}
                type="button"
                onClick={() => setIcon(key)}
                className={cn('focus-ring grid h-9 place-items-center rounded-lg border transition-colors', icon === key ? 'border-accent/60 bg-accent/10 text-accent' : 'border-line/[0.08] text-muted hover:text-fg')}
                aria-label={key}
              >
                <Icon className="h-4 w-4" />
              </button>
            ))}
          </div>
        </div>
        <div className="flex justify-end gap-2 pt-2">
          <Button type="button" variant="ghost" onClick={onClose}>Cancel</Button>
          <Button type="submit" loading={saving}>{editing ? 'Save' : 'Create'}</Button>
        </div>
      </form>
    </Modal>
  );
}

function DeleteDialog({ category, all, onClose }: { category: CategoryWithUsage | null; all: CategoryWithUsage[]; onClose: () => void }) {
  const toast = useToast();
  const { invalidate } = useDataVersion();
  const [target, setTarget] = useState<number | ''>('');
  const [busy, setBusy] = useState(false);
  useEffect(() => setTarget(''), [category]);
  if (!category) return null;
  const alternatives = all.filter((c) => c.type === category.type && c.id !== category.id);
  const inUse = category.transaction_count > 0;

  async function confirm() {
    if (!category) return;
    if (inUse && target === '') return toast.error('Choose where to move its transactions');
    setBusy(true);
    try {
      await categoriesApi.remove(category.id, target === '' ? undefined : target);
      toast.success('Category deleted');
      invalidate();
      onClose();
    } catch (e) {
      toast.error(errorMessage(e, 'Could not delete category'));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal
      open
      onClose={onClose}
      title={`Delete “${category.name}”?`}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>Cancel</Button>
          <Button variant="danger" loading={busy} onClick={confirm}>Delete</Button>
        </>
      }
    >
      <div className="space-y-4 text-sm text-muted">
        <p>Any budgets on this category will be removed.</p>
        {inUse && (
          <div>
            <p className="mb-2">
              It has <span className="font-medium text-fg">{category.transaction_count}</span> transaction(s). Move them to:
            </p>
            <Select value={target} onChange={(e) => setTarget(e.target.value ? Number(e.target.value) : '')} aria-label="Move transactions to">
              <option value="">Choose a category…</option>
              {alternatives.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </Select>
          </div>
        )}
      </div>
    </Modal>
  );
}

function CategoryList({ items, onEdit, onDelete }: { items: CategoryWithUsage[]; onEdit: (c: CategoryWithUsage) => void; onDelete: (c: CategoryWithUsage) => void }) {
  if (!items.length) return <EmptyState icon={Shapes} title="No categories" />;
  return (
    <div className="-mx-2 divide-y divide-line/[0.05]">
      {items.map((c) => (
        <div key={c.id} className="group flex items-center gap-3 rounded-xl px-2 py-2.5 hover:bg-line/[0.03]">
          <CategoryIcon icon={c.icon} color={c.color} />
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-medium">{c.name}</p>
            <p className="text-xs text-muted">{c.transaction_count} transaction{c.transaction_count === 1 ? '' : 's'}</p>
          </div>
          {c.is_default ? <Badge>Default</Badge> : <Badge tone="accent">Custom</Badge>}
          <div className="flex gap-0.5 md:opacity-0 md:transition-opacity md:group-hover:opacity-100 md:group-focus-within:opacity-100">
            <button className="focus-ring rounded-lg p-1.5 text-muted hover:bg-line/[0.06] hover:text-fg" onClick={() => onEdit(c)} aria-label={`Edit ${c.name}`}><Pencil className="h-3.5 w-3.5" /></button>
            <button className="focus-ring rounded-lg p-1.5 text-muted hover:bg-danger/10 hover:text-danger" onClick={() => onDelete(c)} aria-label={`Delete ${c.name}`}><Trash2 className="h-3.5 w-3.5" /></button>
          </div>
        </div>
      ))}
    </div>
  );
}

export default function CategoriesPage() {
  const { data, loading } = useApi(() => categoriesApi.list(), []);
  const [dialog, setDialog] = useState<{ open: boolean; editing: CategoryWithUsage | null; type: TxType }>({ open: false, editing: null, type: 'expense' });
  const [deleting, setDeleting] = useState<CategoryWithUsage | null>(null);
  const all = data ?? [];

  const openNew = (type: TxType) => setDialog({ open: true, editing: null, type });
  const openEdit = (c: CategoryWithUsage) => setDialog({ open: true, editing: c, type: c.type });

  return (
    <>
      <PageHeader title="Categories" subtitle="Organise transactions your way. Names are unique per account." actions={<Button size="sm" onClick={() => openNew('expense')}><Plus className="h-3.5 w-3.5" /> New category</Button>} />
      <div className="grid gap-5 lg:grid-cols-2">
        {(['expense', 'income'] as const).map((type) => (
          <Card key={type}>
            <CardHeader
              title={type === 'expense' ? 'Expense categories' : 'Income categories'}
              subtitle={`${all.filter((c) => c.type === type).length} total`}
              action={<Button size="sm" variant="ghost" onClick={() => openNew(type)}><Plus className="h-3.5 w-3.5" /> Add</Button>}
            />
            {loading && !data ? <ListSkeleton rows={6} /> : <CategoryList items={all.filter((c) => c.type === type)} onEdit={openEdit} onDelete={setDeleting} />}
          </Card>
        ))}
      </div>
      <CategoryDialog open={dialog.open} editing={dialog.editing} defaultType={dialog.type} onClose={() => setDialog((d) => ({ ...d, open: false }))} />
      <DeleteDialog category={deleting} all={all} onClose={() => setDeleting(null)} />
    </>
  );
}
