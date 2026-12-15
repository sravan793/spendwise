import type { ReactNode } from 'react';
import { BarChart3, ShieldCheck, Target } from 'lucide-react';
import { Logo } from '@/components/layout/Logo';

const POINTS = [
  { icon: BarChart3, title: 'See where it goes', text: 'Monthly trends, category breakdowns and weekly spending, computed from your own data.' },
  { icon: Target, title: 'Budgets that warn you', text: 'Set monthly limits overall or per category and get a heads-up at 80%.' },
  { icon: ShieldCheck, title: 'Private by design', text: 'Passwords are hashed and every record is scoped to your account.' },
];

export function AuthLayout({ title, subtitle, children, footer }: { title: string; subtitle: string; children: ReactNode; footer: ReactNode }) {
  return (
    <div className="grid min-h-screen lg:grid-cols-[1.1fr_1fr]">
      <section className="relative hidden overflow-hidden border-r border-line/[0.06] p-12 lg:flex lg:flex-col">
        <div className="pointer-events-none absolute -left-24 top-1/3 h-96 w-96 rounded-full bg-accent/25 blur-[120px]" />
        <div className="pointer-events-none absolute bottom-0 right-0 h-72 w-72 rounded-full bg-accent2/20 blur-[110px]" />
        <Logo />
        <div className="relative mt-auto max-w-md">
          <h2 className="text-4xl font-semibold leading-tight tracking-tight">
            Money, <span className="bg-gradient-to-r from-accent to-accent2 bg-clip-text text-transparent">made legible.</span>
          </h2>
          <p className="mt-4 text-muted">Track income and expenses, set budgets, and understand your habits without spreadsheets.</p>
          <ul className="mt-10 space-y-5">
            {POINTS.map(({ icon: Icon, title, text }) => (
              <li key={title} className="flex gap-4">
                <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl border border-line/10 bg-line/[0.04]">
                  <Icon className="h-[18px] w-[18px] text-accent" />
                </span>
                <div>
                  <p className="text-sm font-medium">{title}</p>
                  <p className="mt-0.5 text-sm text-muted">{text}</p>
                </div>
              </li>
            ))}
          </ul>
        </div>
      </section>
      <section className="flex items-center justify-center px-5 py-12">
        <div className="w-full max-w-sm animate-fade-up">
          <div className="mb-8 lg:hidden"><Logo /></div>
          <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
          <p className="mt-1.5 text-sm text-muted">{subtitle}</p>
          <div className="mt-8">{children}</div>
          <p className="mt-6 text-center text-sm text-muted">{footer}</p>
        </div>
      </section>
    </div>
  );
}
