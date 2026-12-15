import { ChevronLeft, ChevronRight } from 'lucide-react';
import { currentMonthKey, monthKeyLabel, shiftMonthKey } from '@/lib/format';

export function MonthPicker({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const isCurrent = value >= currentMonthKey();
  return (
    <div className="inline-flex h-10 items-center rounded-xl border border-line/10 bg-line/[0.03]">
      <button className="focus-ring grid h-full w-9 place-items-center rounded-l-xl text-muted hover:text-fg" onClick={() => onChange(shiftMonthKey(value, -1))} aria-label="Previous month">
        <ChevronLeft className="h-4 w-4" />
      </button>
      <span className="min-w-[8.5rem] px-1 text-center text-sm font-medium">{monthKeyLabel(value)}</span>
      <button
        className="focus-ring grid h-full w-9 place-items-center rounded-r-xl text-muted hover:text-fg disabled:opacity-30"
        onClick={() => onChange(shiftMonthKey(value, 1))}
        disabled={isCurrent}
        aria-label="Next month"
      >
        <ChevronRight className="h-4 w-4" />
      </button>
    </div>
  );
}
