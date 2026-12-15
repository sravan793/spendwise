import type { LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';
import { cn } from '@/lib/cn';

interface Props {
  label: string;
  value: string;
  icon: LucideIcon;
  tone?: 'accent' | 'success' | 'danger' | 'accent2';
  footer?: ReactNode;
  highlight?: boolean;
}

const TONES = {
  accent: 'text-accent bg-accent/10',
  accent2: 'text-accent2 bg-accent2/10',
  success: 'text-success bg-success/10',
  danger: 'text-danger bg-danger/10',
};

export function StatCard({ label, value, icon: Icon, tone = 'accent', footer, highlight }: Props) {
  return (
    <div
      className={cn(
        'glass relative overflow-hidden p-4 transition-transform sm:p-5 duration-300 hover:-translate-y-0.5',
        highlight && 'border-accent/20 bg-gradient-to-br from-accent/[0.18] via-surface/70 to-accent2/[0.10]',
      )}
    >
      {highlight && <div className="pointer-events-none absolute -right-10 -top-10 h-32 w-32 rounded-full bg-accent/30 blur-3xl" />}
      <div className="relative flex items-center justify-between">
        <span className="text-xs font-medium uppercase tracking-wider text-muted">{label}</span>
        <span className={cn('grid h-8 w-8 place-items-center rounded-lg', TONES[tone])}>
          <Icon className="h-4 w-4" />
        </span>
      </div>
      <p className="num relative mt-3 truncate text-lg font-semibold tracking-tight sm:text-2xl md:text-[26px]" title={value}>{value}</p>
      {footer && <div className="relative mt-2 text-xs text-muted">{footer}</div>}
    </div>
  );
}
