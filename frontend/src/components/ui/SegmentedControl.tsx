import { cn } from '@/lib/cn';

interface Option<T extends string> {
  value: T;
  label: string;
}

export function SegmentedControl<T extends string>({ value, options, onChange, className }: { value: T; options: Option<T>[]; onChange: (v: T) => void; className?: string }) {
  return (
    <div className={cn('inline-flex rounded-xl border border-line/10 bg-line/[0.03] p-1', className)} role="tablist">
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          role="tab"
          aria-selected={value === o.value}
          onClick={() => onChange(o.value)}
          className={cn(
            'focus-ring flex-1 rounded-lg px-3 py-1.5 text-xs font-medium transition-all',
            value === o.value ? 'bg-elevated text-fg shadow-sm ring-1 ring-line/10' : 'text-muted hover:text-fg',
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}
