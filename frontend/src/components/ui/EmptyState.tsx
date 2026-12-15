import type { LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';

export function EmptyState({ icon: Icon, title, description, action }: { icon: LucideIcon; title: string; description?: string; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center justify-center px-6 py-12 text-center">
      <div className="mb-4 grid h-12 w-12 place-items-center rounded-2xl border border-line/10 bg-gradient-to-br from-accent/20 to-accent2/10">
        <Icon className="h-5 w-5 text-accent" />
      </div>
      <h4 className="text-sm font-semibold">{title}</h4>
      {description && <p className="mt-1 max-w-xs text-xs leading-relaxed text-muted">{description}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}
