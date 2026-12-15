import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { BarChart3, LayoutDashboard, LogOut, Moon, Plus, Receipt, Shapes, Sun, Target, UserRound } from 'lucide-react';
import { Logo } from './Logo';
import { QuickAddProvider, useQuickAdd } from './QuickAdd';
import { useAuth } from '@/context/AuthContext';
import { useTheme } from '@/context/ThemeContext';
import { useToast } from '@/context/ToastContext';
import { cn } from '@/lib/cn';

const NAV = [
  { to: '/', label: 'Dashboard', short: 'Home', icon: LayoutDashboard },
  { to: '/transactions', label: 'Transactions', short: 'Activity', icon: Receipt },
  { to: '/budgets', label: 'Budgets', short: 'Budgets', icon: Target },
  { to: '/analytics', label: 'Analytics', short: 'Insights', icon: BarChart3 },
  { to: '/categories', label: 'Categories', short: 'Categories', icon: Shapes },
];

function initials(name: string) {
  return name.split(/\s+/).filter(Boolean).slice(0, 2).map((p) => p[0]!.toUpperCase()).join('');
}

function Shell() {
  const { user, logout } = useAuth();
  const { theme, toggle } = useTheme();
  const { openNew } = useQuickAdd();
  const toast = useToast();
  const navigate = useNavigate();
  const location = useLocation();

  async function handleLogout() {
    await logout();
    toast.info('Signed out');
    navigate('/login', { replace: true });
  }

  const ThemeIcon = theme === 'dark' ? Sun : Moon;

  return (
    <div className="min-h-screen md:pl-64">
      {/* Desktop sidebar */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 flex-col border-r border-line/[0.06] bg-surface/40 px-4 py-6 backdrop-blur-xl md:flex">
        <div className="px-2"><Logo /></div>
        <button
          onClick={() => openNew()}
          className="focus-ring mt-8 flex h-10 items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-accent to-accent2 text-sm font-medium text-white shadow-glow transition hover:brightness-110"
        >
          <Plus className="h-4 w-4" /> New transaction
        </button>
        <nav className="mt-6 flex-1 space-y-1">
          {NAV.map(({ to, label, icon: Icon }) => (
            <NavLink
              key={to}
              to={to}
              end={to === '/'}
              className={({ isActive }) =>
                cn(
                  'focus-ring group relative flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm transition-colors',
                  isActive ? 'bg-line/[0.06] font-medium text-fg' : 'text-muted hover:bg-line/[0.03] hover:text-fg',
                )
              }
            >
              {({ isActive }) => (
                <>
                  {isActive && <span className="absolute left-0 top-1/2 h-5 w-[3px] -translate-y-1/2 rounded-r-full bg-gradient-to-b from-accent to-accent2" />}
                  <Icon className={cn('h-[18px] w-[18px]', isActive && 'text-accent')} />
                  {label}
                </>
              )}
            </NavLink>
          ))}
        </nav>
        <div className="space-y-1 border-t border-line/[0.06] pt-4">
          <button onClick={toggle} className="focus-ring flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm text-muted hover:bg-line/[0.03] hover:text-fg">
            <ThemeIcon className="h-[18px] w-[18px]" /> {theme === 'dark' ? 'Light mode' : 'Dark mode'}
          </button>
          <NavLink
            to="/profile"
            className={({ isActive }) => cn('focus-ring flex items-center gap-3 rounded-xl px-3 py-2.5 hover:bg-line/[0.03]', isActive && 'bg-line/[0.06]')}
          >
            <span className="grid h-8 w-8 place-items-center rounded-full bg-gradient-to-br from-accent/30 to-accent2/30 text-xs font-semibold">
              {user ? initials(user.name) : ''}
            </span>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-sm font-medium">{user?.name}</span>
              <span className="block truncate text-xs text-muted">{user?.email}</span>
            </span>
          </NavLink>
          <button onClick={handleLogout} className="focus-ring flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm text-muted hover:bg-danger/10 hover:text-danger">
            <LogOut className="h-[18px] w-[18px]" /> Sign out
          </button>
        </div>
      </aside>

      {/* Mobile top bar */}
      <header className="sticky top-0 z-30 flex items-center justify-between border-b border-line/[0.06] bg-bg/70 px-4 py-3 backdrop-blur-xl md:hidden">
        <Logo />
        <div className="flex items-center gap-1">
          <button onClick={toggle} className="focus-ring rounded-xl p-2 text-muted hover:text-fg" aria-label="Toggle theme">
            <ThemeIcon className="h-5 w-5" />
          </button>
          <NavLink to="/profile" className="focus-ring rounded-xl p-2 text-muted hover:text-fg" aria-label="Profile">
            <UserRound className="h-5 w-5" />
          </NavLink>
        </div>
      </header>

      <main key={location.pathname} className="mx-auto max-w-7xl animate-fade-up px-4 pb-28 pt-6 md:px-8 md:pb-12 md:pt-10">
        <Outlet />
      </main>

      {/* Mobile FAB + bottom nav */}
      <button
        onClick={() => openNew()}
        className="focus-ring fixed bottom-[84px] right-4 z-40 grid h-14 w-14 place-items-center rounded-2xl bg-gradient-to-br from-accent to-accent2 text-white shadow-glow active:scale-95 md:hidden"
        aria-label="New transaction"
      >
        <Plus className="h-6 w-6" />
      </button>
      <nav className="fixed inset-x-0 bottom-0 z-30 border-t border-line/[0.06] bg-bg/80 pb-[env(safe-area-inset-bottom)] backdrop-blur-xl md:hidden">
        <div className="grid grid-cols-5">
          {NAV.map(({ to, short, icon: Icon }) => (
            <NavLink
              key={to}
              to={to}
              end={to === '/'}
              className={({ isActive }) =>
                cn('flex flex-col items-center gap-1 py-2.5 text-[10px] font-medium transition-colors', isActive ? 'text-accent' : 'text-muted')
              }
            >
              <Icon className="h-5 w-5" />
              {short}
            </NavLink>
          ))}
        </div>
      </nav>
    </div>
  );
}

export function AppLayout() {
  return (
    <QuickAddProvider>
      <Shell />
    </QuickAddProvider>
  );
}
