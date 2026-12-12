import { KeyRound, Languages, LogOut } from 'lucide-react';
import { useEffect, useState } from 'react';
import { NavLink, useOutlet } from 'react-router';
import { toast } from 'sonner';
import { useAuth } from '@/auth/auth-context';
import { Button } from '@/components/ui/Button';
import { Drawer } from '@/components/ui/Drawer';
import { ErrorBox } from '@/components/ui/ErrorBox';
import { TextField } from '@/components/ui/TextField';
import { api } from '@/lib/api-client';
import { applyLang, setLang, useLang, useT } from './i18n';

/** The language switch: عربي ⇄ English. */
export function LangSwitch() {
  const lang = useLang();
  return (
    <button
      type="button"
      role="switch"
      aria-checked={lang === 'en'}
      onClick={() => setLang(lang === 'ar' ? 'en' : 'ar')}
      className="focus-ring inline-flex items-center gap-2 rounded-full border border-line bg-surface px-2 py-1 text-xs font-semibold"
      title="عربي / English"
    >
      <Languages className="size-3.5 text-gold" />
      <span className={`rounded-full px-2 py-0.5 ${lang === 'ar' ? 'bg-gold text-white' : 'text-muted'}`}>عربي</span>
      <span className={`rounded-full px-2 py-0.5 ${lang === 'en' ? 'bg-gold text-white' : 'text-muted'}`}>EN</span>
    </button>
  );
}

/** A new password: the temporary one changed first, or any time from the header. */
function PasswordForm({ onDone, onCancel }: { onDone: () => void; onCancel?: () => void }) {
  const t = useT();
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [again, setAgain] = useState('');
  const [error, setError] = useState<unknown>(null);
  const [saving, setSaving] = useState(false);
  const mismatch = again.length > 0 && next !== again;
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (mismatch || !current || next.length < 8) return;
    setSaving(true);
    setError(null);
    try {
      await api.post('/auth/change-password', { currentPassword: current, newPassword: next });
      onDone();
    } catch (err) {
      setError(err);
    } finally {
      setSaving(false);
    }
  };
  return (
    <form onSubmit={submit} className="space-y-3">
      <TextField label={t('currentPassword')} type="password" autoComplete="current-password" value={current} onChange={(e) => setCurrent(e.target.value)} />
      <TextField label={t('newPassword')} type="password" autoComplete="new-password" hint={t('passwordRule')} value={next} onChange={(e) => setNext(e.target.value)} />
      <TextField
        label={t('confirmPassword')}
        type="password"
        autoComplete="new-password"
        value={again}
        error={mismatch ? t('passwordsDiffer') : undefined}
        onChange={(e) => setAgain(e.target.value)}
      />
      {error ? <ErrorBox error={error} /> : null}
      <div className="flex justify-end gap-2">
        {onCancel && (
          <Button type="button" variant="ghost" onClick={onCancel}>
            {t('cancel')}
          </Button>
        )}
        <Button type="submit" loading={saving} disabled={mismatch || !current || next.length < 8}>
          {t('save')}
        </Button>
      </div>
    </form>
  );
}

function Brand() {
  return (
    <div className="flex items-center gap-3">
      <img src="/logo-mark.png" alt="" className="w-9" />
      <div dir="ltr" className="text-start leading-tight">
        <div className="gold-text text-sm font-bold tracking-widest whitespace-nowrap">HAMMER LINE</div>
        <div className="text-[9px] tracking-[0.14em] whitespace-nowrap text-muted">SHIPPING &amp; LOGISTICS</div>
      </div>
    </div>
  );
}

/**
 * The client portal's frame: the client's name, its three parts, the language switch,
 * the password and signing out. A temporary password is changed before anything else.
 */
export function PortalShell() {
  const { user, logout } = useAuth();
  const t = useT();
  const lang = useLang();
  const outlet = useOutlet();
  const [changing, setChanging] = useState(false);

  useEffect(() => {
    applyLang(lang);
    document.title = `HAMMER LINE · ${t('portal')}`;
  }, [lang, t]);

  // the session ends with the password change: in again with the new one
  const changed = () => {
    toast.success(t('passwordChanged'));
    void logout();
  };

  if (user?.mustChangePassword) {
    return (
      <div className="grid min-h-screen place-items-center bg-bg p-4">
        <div className="card w-full max-w-md space-y-4 p-6">
          <div className="flex items-center justify-between">
            <Brand />
            <LangSwitch />
          </div>
          <h1 className="text-lg font-bold">{t('changePassword')}</h1>
          <p className="text-sm text-muted">{t('mustChange')}</p>
          <PasswordForm onDone={changed} />
          <button type="button" className="text-xs text-muted hover:text-gold" onClick={() => void logout()}>
            {t('logout')}
          </button>
        </div>
      </div>
    );
  }

  const tab = ({ isActive }: { isActive: boolean }) =>
    `rounded-xl px-4 py-2 text-sm font-semibold transition-colors ${isActive ? 'bg-gold/12 text-gold' : 'text-muted hover:text-ink'}`;
  return (
    <div className="min-h-screen bg-bg">
      <header className="sticky top-0 z-20 border-b border-line bg-surface/95 backdrop-blur">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-3 px-4 py-3">
          <Brand />
          <span className="hidden h-6 w-px bg-line sm:block" />
          <div className="min-w-0">
            <div className="text-xs text-muted">{t('portal')}</div>
            <div className="truncate font-bold">{user?.client?.name}</div>
          </div>
          <div className="ms-auto flex items-center gap-2">
            <LangSwitch />
            <button
              type="button"
              onClick={() => setChanging(true)}
              className="focus-ring rounded-lg p-2 text-muted hover:bg-gold/10 hover:text-gold"
              title={t('changePassword')}
              aria-label={t('changePassword')}
            >
              <KeyRound className="size-4" />
            </button>
            <button
              type="button"
              onClick={() => void logout()}
              className="focus-ring flex items-center gap-1 rounded-lg px-2 py-2 text-sm text-muted hover:bg-danger/10 hover:text-danger"
            >
              <LogOut className="size-4" /> <span className="hidden sm:inline">{t('logout')}</span>
            </button>
          </div>
        </div>
        <nav className="mx-auto flex max-w-6xl gap-1 overflow-x-auto px-4 pb-2" aria-label={t('portal')}>
          <NavLink to="/" end className={tab}>
            {t('shipments')}
          </NavLink>
          <NavLink to="/invoices" className={tab}>
            {t('invoices')}
          </NavLink>
          <NavLink to="/statement" className={tab}>
            {t('statement')}
          </NavLink>
        </nav>
      </header>
      <main className="mx-auto max-w-6xl px-4 py-6">{outlet}</main>
      <Drawer open={changing} onClose={() => setChanging(false)} title={t('changePassword')}>
        <PasswordForm onDone={changed} onCancel={() => setChanging(false)} />
      </Drawer>
    </div>
  );
}
