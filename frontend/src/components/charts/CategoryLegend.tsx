import { useMoney } from '@/hooks/useMoney';
import type { CategorySlice } from '@/types';

export function CategoryLegend({ data, limit = 6 }: { data: CategorySlice[]; limit?: number }) {
  const { fmt } = useMoney();
  const shown = data.slice(0, limit);
  const rest = data.slice(limit);
  const restTotal = rest.reduce((s, d) => s + d.amount, 0);
  const restPct = rest.reduce((s, d) => s + d.percent, 0);
  return (
    <ul className="space-y-2.5">
      {shown.map((s) => (
        <li key={s.category_id} className="flex items-center gap-2.5 text-sm">
          <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: s.color }} />
          <span className="min-w-0 flex-1 truncate text-fg/90">{s.name}</span>
          <span className="num text-xs text-muted">{s.percent.toFixed(1)}%</span>
          <span className="num w-24 text-right font-medium">{fmt(s.amount)}</span>
        </li>
      ))}
      {rest.length > 0 && (
        <li className="flex items-center gap-2.5 text-sm text-muted">
          <span className="h-2.5 w-2.5 shrink-0 rounded-full bg-line/20" />
          <span className="flex-1">{rest.length} more</span>
          <span className="num text-xs">{restPct.toFixed(1)}%</span>
          <span className="num w-24 text-right">{fmt(restTotal)}</span>
        </li>
      )}
    </ul>
  );
}
