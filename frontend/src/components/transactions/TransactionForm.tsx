import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { Button } from '@/components/ui/Button';
import { Input, Label, Select } from '@/components/ui/Field';
import { Modal } from '@/components/ui/Modal';
import { SegmentedControl } from '@/components/ui/SegmentedControl';
import { useDataVersion } from '@/context/DataContext';
import { useToast } from '@/context/ToastContext';
import { useMoney } from '@/hooks/useMoney';
import { currencySymbol, todayISO } from '@/lib/format';
import { errorMessage } from '@/services/api';
import { categoriesApi, transactionsApi } from '@/services/resources';
import type { Category, Transaction, TxType } from '@/types';

interface Props {
  open: boolean;
  onClose: () => void;
  transaction?: Transaction | null;
  defaultType?: TxType;
}

export function TransactionForm({ open, onClose, transaction, defaultType = 'expense' }: Props) {
  const toast = useToast();
  const { invalidate, version } = useDataVersion();
  const { currency } = useMoney();
  const [categories, setCategories] = useState<Category[]>([]);
  const [type, setType] = useState<TxType>(defaultType);
  const [amount, setAmount] = useState('');
  const [categoryId, setCategoryId] = useState<number | ''>('');
  const [date, setDate] = useState(todayISO());
  const [description, setDescription] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    categoriesApi.list().then(setCategories).catch((e) => toast.error(errorMessage(e, 'Could not load categories')));
  }, [open, version, toast]);

  // Reset fields whenever the dialog opens.
  useEffect(() => {
    if (!open) return;
    if (transaction) {
      setType(transaction.type);
      setAmount(String(transaction.amount));
      setCategoryId(transaction.category.id);
      setDate(transaction.date);
      setDescription(transaction.description);
    } else {
      setType(defaultType);
      setAmount('');
      setCategoryId('');
      setDate(todayISO());
      setDescription('');
    }
  }, [open, transaction, defaultType]);

  const options = useMemo(() => categories.filter((c) => c.type === type), [categories, type]);

  // Keep the selected category valid for the chosen type.
  useEffect(() => {
    if (categories.length && categoryId !== '' && !options.some((c) => c.id === categoryId)) setCategoryId('');
  }, [categories, options, categoryId]);

  async function submit(e: FormEvent) {
    e.preventDefault();
    const value = Number(amount);
    if (!Number.isFinite(value) || value <= 0) return toast.error('Enter an amount greater than zero');
    if (!/^\d+(\.\d{1,2})?$/.test(amount.trim())) return toast.error('Amount can have at most 2 decimal places');
    if (categoryId === '') return toast.error('Choose a category');
    setSaving(true);
    const payload = { type, amount: value, category_id: categoryId, date, description: description.trim() };
    try {
      if (transaction) {
        await transactionsApi.update(transaction.id, payload);
        toast.success('Transaction updated');
      } else {
        await transactionsApi.create(payload);
        toast.success(type === 'income' ? 'Income added' : 'Expense added');
      }
      invalidate();
      onClose();
    } catch (err) {
      toast.error(errorMessage(err, 'Could not save transaction'));
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal open={open} onClose={onClose} title={transaction ? 'Edit transaction' : 'New transaction'}>
      <form onSubmit={submit} className="space-y-4">
        <SegmentedControl
          className="w-full"
          value={type}
          onChange={setType}
          options={[
            { value: 'expense', label: 'Expense' },
            { value: 'income', label: 'Income' },
          ]}
        />
        <div>
          <Label htmlFor="tx-amount">Amount</Label>
          <div className="relative">
            <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-lg font-medium text-muted">{currencySymbol(currency)}</span>
            <input
              id="tx-amount"
              inputMode="decimal"
              autoComplete="off"
              placeholder="0.00"
              value={amount}
              onChange={(e) => setAmount(e.target.value.replace(/[^\d.]/g, ''))}
              className="focus-ring num h-14 w-full rounded-xl border border-line/10 bg-line/[0.03] pl-9 pr-4 text-2xl font-semibold tracking-tight focus:border-accent/50"
              required
            />
          </div>
        </div>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <Label htmlFor="tx-category">Category</Label>
            <Select id="tx-category" value={categoryId} onChange={(e) => setCategoryId(e.target.value ? Number(e.target.value) : '')} required>
              <option value="">Select…</option>
              {options.map((c) => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
            </Select>
          </div>
          <div>
            <Label htmlFor="tx-date">Date</Label>
            <Input id="tx-date" type="date" value={date} min="2000-01-01" max="2100-12-31" onChange={(e) => setDate(e.target.value)} required />
          </div>
        </div>
        <div>
          <Label htmlFor="tx-desc" hint={<span className="text-[10px]">{description.length}/255</span>}>Description</Label>
          <Input id="tx-desc" maxLength={255} placeholder="e.g. Lunch with friends" value={description} onChange={(e) => setDescription(e.target.value)} />
        </div>
        <div className="flex justify-end gap-2 pt-2">
          <Button type="button" variant="ghost" onClick={onClose}>Cancel</Button>
          <Button type="submit" loading={saving}>{transaction ? 'Save changes' : 'Add transaction'}</Button>
        </div>
      </form>
    </Modal>
  );
}
