import { cn } from '@/lib/cn';
import type { BudgetState } from '@/types';

const TONE: Record<BudgetState, string> = {
  ok: 'from-accent to-accent2',
  warning: 'from-warning to-[rgb(var(--warning)/0.7)]',
  exceeded: 'from-danger to-[rgb(var(--danger)/0.7)]',
};

export function ProgressBar({ percent, status = 'ok', className }: { percent: number; status?: BudgetState; className?: string }) {
  const width = Math.max(0, Math.min(100, percent));
  return (
    <div
      className={cn('h-2 w-full overflow-hidden rounded-full bg-line/[0.07]', className)}
      role="progressbar"
      aria-valuenow={Math.round(percent)}
      aria-valuemin={0}
      aria-valuemax={100}
    >
      <div className={cn('h-full rounded-full bg-gradient-to-r transition-[width] duration-700 ease-out', TONE[status])} style={{ width: `${width}%` }} />
    </div>
  );
}
