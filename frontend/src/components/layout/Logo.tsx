export function Logo({ compact = false }: { compact?: boolean }) {
  return (
    <div className="flex items-center gap-2.5">
      <span className="grid h-8 w-8 place-items-center rounded-[10px] bg-gradient-to-br from-accent to-accent2 shadow-glow">
        <svg viewBox="0 0 32 32" className="h-5 w-5" aria-hidden>
          <path d="M10 19.5c0 2 2.2 3.5 6 3.5s6-1.4 6-3.6c0-4.8-11.4-2.5-11.4-7 0-2 2.2-3.4 5.4-3.4 3 0 5.2 1.2 5.6 3" fill="none" stroke="#fff" strokeWidth="2.6" strokeLinecap="round" />
        </svg>
      </span>
      {!compact && <span className="text-[15px] font-semibold tracking-tight">SpendWise</span>}
    </div>
  );
}
