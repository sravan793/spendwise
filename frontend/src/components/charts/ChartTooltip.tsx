import type { TooltipProps } from 'recharts';
import { useMoney } from '@/hooks/useMoney';

type Props = TooltipProps<number, string>;

export function ChartTooltip({ active, payload, label }: Props) {
  const { fmt } = useMoney();
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-xl border border-line/10 bg-elevated/95 px-3 py-2 text-xs shadow-xl backdrop-blur-xl">
      {label !== undefined && <p className="mb-1 font-medium text-fg">{label}</p>}
      {payload.map((p) => (
        <div key={String(p.dataKey ?? p.name)} className="flex items-center gap-2 text-muted">
          <span className="h-2 w-2 rounded-full" style={{ background: (p.payload?.color as string) ?? p.color }} />
          <span className="capitalize">{p.name}</span>
          <span className="num ml-auto pl-3 font-medium text-fg">{fmt(Number(p.value ?? 0))}</span>
        </div>
      ))}
    </div>
  );
}
