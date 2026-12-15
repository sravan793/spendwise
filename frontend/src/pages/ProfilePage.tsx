import { useEffect, useState, type FormEvent } from 'react';
import { KeyRound, Moon, Sun, UserRound } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Card, CardHeader } from '@/components/ui/Card';
import { Input, Label } from '@/components/ui/Field';
import { PageHeader } from '@/components/ui/PageHeader';
import { PasswordHints, passwordChecks } from './RegisterPage';
import { useAuth } from '@/context/AuthContext';
import { useTheme } from '@/context/ThemeContext';
import { useToast } from '@/context/ToastContext';
import { useDataVersion } from '@/context/DataContext';
import { cn } from '@/lib/cn';
import { CURRENCIES, formatMoney } from '@/lib/format';
import { errorMessage } from '@/services/api';
import { usersApi } from '@/services/resources';
import type { Currency } from '@/types';

export default function ProfilePage() {
  const { user, setUser } = useAuth();
  const { theme, setTheme } = useTheme();
  const { invalidate } = useDataVersion();
  const toast = useToast();
  const [name, setName] = useState(user?.name ?? '');
  const [email, setEmail] = useState(user?.email ?? '');
  const [savingProfile, setSavingProfile] = useState(false);
  const [currentPw, setCurrentPw] = useState('');
  const [newPw, setNewPw] = useState('');
  const [confirmPw, setConfirmPw] = useState('');
  const [savingPw, setSavingPw] = useState(false);
  const [savingCurrency, setSavingCurrency] = useState<Currency | null>(null);

  useEffect(() => {
    setName(user?.name ?? '');
    setEmail(user?.email ?? '');
  }, [user?.name, user?.email]);

  if (!user) return null;
  const dirty = name.trim() !== user.name || email.trim().toLowerCase() !== user.email;
  const pwValid = currentPw && passwordChecks(newPw).every((c) => c.ok) && newPw === confirmPw;

  async function saveProfile(e: FormEvent) {
    e.preventDefault();
    setSavingProfile(true);
    try {
      setUser(await usersApi.update({ name: name.trim(), email: email.trim() }));
      toast.success('Profile updated');
    } catch (err) {
      toast.error(errorMessage(err, 'Could not update profile'));
    } finally {
      setSavingProfile(false);
    }
  }

  async function changeCurrency(c: Currency) {
    if (c === user?.currency) return;
    setSavingCurrency(c);
    try {
      setUser(await usersApi.update({ currency: c }));
      invalidate();
      toast.success(`Currency set to ${c}`);
    } catch (err) {
      toast.error(errorMessage(err, 'Could not change currency'));
    } finally {
      setSavingCurrency(null);
    }
  }

  async function changePassword(e: FormEvent) {
    e.preventDefault();
    if (newPw !== confirmPw) return toast.error('New passwords do not match');
    setSavingPw(true);
    try {
      setUser(await usersApi.changePassword(currentPw, newPw));
      setCurrentPw('');
      setNewPw('');
      setConfirmPw('');
      toast.success('Password changed. Other sessions were signed out.');
    } catch (err) {
      toast.error(errorMessage(err, 'Could not change password'));
    } finally {
      setSavingPw(false);
    }
  }

  return (
    <>
      <PageHeader title="Profile" subtitle={`Member since ${new Date(user.created_at).toLocaleDateString('en-IN', { month: 'long', year: 'numeric' })}`} />
      <div className="grid gap-5 lg:grid-cols-2">
        <Card>
          <CardHeader title={<span className="flex items-center gap-2"><UserRound className="h-4 w-4 text-accent" /> Account</span>} />
          <form onSubmit={saveProfile} className="space-y-4">
            <div><Label htmlFor="p-name">Name</Label><Input id="p-name" maxLength={100} value={name} onChange={(e) => setName(e.target.value)} required /></div>
            <div><Label htmlFor="p-email">Email</Label><Input id="p-email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} required /></div>
            <Button type="submit" loading={savingProfile} disabled={!dirty || !name.trim() || !email.trim()}>Save changes</Button>
          </form>
        </Card>

        <Card>
          <CardHeader title="Preferences" subtitle="Saved to your account" />
          <Label>Currency</Label>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {CURRENCIES.map((c) => (
              <button
                key={c.code}
                onClick={() => changeCurrency(c.code)}
                disabled={savingCurrency !== null}
                className={cn(
                  'focus-ring rounded-xl border p-3 text-left transition-all',
                  user.currency === c.code ? 'border-accent/60 bg-accent/10 shadow-glow' : 'border-line/10 hover:border-line/20',
                )}
              >
                <span className="text-lg font-semibold">{c.symbol}</span>
                <span className="mt-1 block text-xs font-medium">{c.code}</span>
                <span className="block truncate text-[11px] text-muted">{c.label}</span>
              </button>
            ))}
          </div>
          <p className="mt-2 text-xs text-muted">
            Display only - amounts are not converted. Preview: {formatMoney(12345.67, user.currency)}
          </p>

          <div className="mt-6">
            <Label>Theme</Label>
            <div className="grid grid-cols-2 gap-2">
              {(['dark', 'light'] as const).map((t) => {
                const Icon = t === 'dark' ? Moon : Sun;
                return (
                  <button
                    key={t}
                    onClick={() => setTheme(t)}
                    className={cn('focus-ring flex items-center gap-2 rounded-xl border p-3 text-sm capitalize transition-all', theme === t ? 'border-accent/60 bg-accent/10' : 'border-line/10 hover:border-line/20')}
                  >
                    <Icon className="h-4 w-4" /> {t}
                  </button>
                );
              })}
            </div>
          </div>
        </Card>

        <Card className="lg:col-span-2">
          <CardHeader title={<span className="flex items-center gap-2"><KeyRound className="h-4 w-4 text-accent" /> Change password</span>} subtitle="You'll stay signed in here; other devices are signed out." />
          <form onSubmit={changePassword} className="grid gap-4 md:grid-cols-3">
            <div><Label htmlFor="pw-current">Current password</Label><Input id="pw-current" type="password" autoComplete="current-password" value={currentPw} onChange={(e) => setCurrentPw(e.target.value)} required /></div>
            <div>
              <Label htmlFor="pw-new">New password</Label>
              <Input id="pw-new" type="password" autoComplete="new-password" maxLength={72} value={newPw} onChange={(e) => setNewPw(e.target.value)} required />
              <PasswordHints password={newPw} />
            </div>
            <div>
              <Label htmlFor="pw-confirm">Confirm new password</Label>
              <Input id="pw-confirm" type="password" autoComplete="new-password" maxLength={72} value={confirmPw} onChange={(e) => setConfirmPw(e.target.value)} required className={cn(confirmPw && confirmPw !== newPw && 'border-danger/60')} />
              {confirmPw && confirmPw !== newPw && <p className="mt-1.5 text-[11px] text-danger">Passwords don't match</p>}
            </div>
            <div className="md:col-span-3"><Button type="submit" loading={savingPw} disabled={!pwValid}>Update password</Button></div>
          </form>
        </Card>
      </div>
    </>
  );
}
