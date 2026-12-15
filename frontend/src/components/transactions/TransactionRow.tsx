import { Pencil, Trash2 } from 'lucide-react';
import { CategoryIcon } from './CategoryIcon';
import { formatDate } from '@/lib/format';
import { useMoney } from '@/hooks/useMoney';
import { cn } from '@/lib/cn';
import type { Transaction } from '@/types';

interface Props {
  tx: Transaction;
  onEdit?: (tx: Transaction) => void;
  onDelete?: (tx: Transaction) => void;
}

export function TransactionRow({ tx, onEdit, onDelete }: Props) {
  const { fmt } = useMoney();
  const income = tx.type === 'income';
  return (
    <div className="group flex items-center gap-3 rounded-xl px-2 py-2.5 transition-colors hover:bg-line/[0.03]">
      <CategoryIcon icon={tx.category.icon} color={tx.category.color} />
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-medium">{tx.description || tx.category.name}</p>
        <p className="truncate text-xs text-muted">
          {tx.category.name} · {formatDate(tx.date)}
        </p>
      </div>
      <span className={cn('num whitespace-nowrap text-sm font-semibold', income ? 'text-success' : 'text-fg')}>
        {income ? '+' : '−'}
        {fmt(tx.amount)}
      </span>
      {(onEdit || onDelete) && (
        <div className="flex items-center gap-0.5 opacity-100 transition-opacity md:opacity-0 md:group-hover:opacity-100 md:group-focus-within:opacity-100">
          {onEdit && (
            <button className="focus-ring rounded-lg p-1.5 text-muted hover:bg-line/[0.06] hover:text-fg" onClick={() => onEdit(tx)} aria-label="Edit transaction">
              <Pencil className="h-3.5 w-3.5" />
            </button>
          )}
          {onDelete && (
            <button className="focus-ring rounded-lg p-1.5 text-muted hover:bg-danger/10 hover:text-danger" onClick={() => onDelete(tx)} aria-label="Delete transaction">
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      )}
    </div>
  );
}
