import { useQuery } from '@tanstack/react-query';
import { Ban, Check, Globe, KeyRound, Plus } from 'lucide-react';
import { useState } from 'react';
import { Button } from '@/components/ui/Button';
import { Drawer } from '@/components/ui/Drawer';
import { EmptyState } from '@/components/ui/EmptyState';
import { ErrorBox } from '@/components/ui/ErrorBox';
import { Badge, IconButton } from '@/components/ui/misc';
import { TextField } from '@/components/ui/TextField';
import { api } from '@/lib/api-client';
import { formatDate } from '@/lib/format';
import { useAction } from '@/lib/mutations';

interface PortalUser {
  id: number;
  email: string;
  displayName: string | null;
  isActive: boolean;
  mustChangePassword: boolean;
  lastLoginAt: string | null;
  createdAt: string;
}

const key = (clientId: number) => ['clients', 'portal-users', clientId];

/** A temporary password: letters and digits, easy to read out (no 0/O, 1/l). */
function temporaryPassword() {
  const chars = 'abcdefghjkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const pick = (set: string) => set[crypto.getRandomValues(new Uint32Array(1))[0] % set.length];
  return Array.from({ length: 8 }, () => pick(chars)).join('') + pick('23456789') + pick('abcdefghjkmnpqrstuvwxyz');
}

/**
 * «حسابات البوابة» on a client's page: its people's accounts on the client portal (they
 * see its shipments, invoices and statement only). Made with a temporary password,
 * changed at the first sign-in; stopped or given a new temporary password here.
 */
export function PortalUsersSection({ clientId }: { clientId: number }) {
  const { data: users = [], error } = useQuery({
    queryKey: key(clientId),
    queryFn: () => api.get<PortalUser[]>(`/clients/${clientId}/portal-users`),
  });
  const [adding, setAdding] = useState(false);
  const [resetting, setResetting] = useState<PortalUser | null>(null);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  // shown once, to hand to the client
  const [given, setGiven] = useState<{ email: string; password: string } | null>(null);

  const create = useAction(
    () => api.post<PortalUser>(`/clients/${clientId}/portal-users`, { displayName: name.trim(), email: email.trim(), password }),
    { success: 'تم إنشاء الحساب', invalidate: [key(clientId)] },
  );
  const toggle = useAction(
    (u: PortalUser) => api.patch(`/clients/${clientId}/portal-users/${u.id}`, { isActive: !u.isActive }),
    { success: 'تم', invalidate: [key(clientId)] },
  );
  const reset = useAction(
    (u: PortalUser) => api.post(`/clients/${clientId}/portal-users/${u.id}/reset-password`, { password }),
    { success: 'تم تعيين كلمة سر مؤقتة', invalidate: [key(clientId)] },
  );

  const startAdd = () => {
    setName('');
    setEmail('');
    setPassword(temporaryPassword());
    setGiven(null);
    setAdding(true);
  };
  const startReset = (u: PortalUser) => {
    setPassword(temporaryPassword());
    setGiven(null);
    setResetting(u);
  };

  return (
    <section>
      <div className="mb-2 flex items-center gap-2">
        <Globe className="size-4 text-gold" />
        <h3 className="font-bold">حسابات بوابة العملاء</h3>
        <span className="text-xs text-muted">يرى العميل شحناته وفواتيره المعتمدة وكشف حسابه فقط</span>
        <Button variant="ghost" className="ms-auto h-8 px-3 text-xs" icon={<Plus className="size-3.5" />} onClick={startAdd}>
          حساب جديد
        </Button>
      </div>
      {error ? <ErrorBox error={error} /> : null}
      <div className="space-y-2">
        {users.map((u) => (
          <div key={u.id} className="flex items-center gap-3 rounded-xl border border-line p-2.5">
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2 font-semibold">
                {u.displayName ?? u.email}
                {!u.isActive && <Badge tone="danger">موقوف</Badge>}
                {u.isActive && u.mustChangePassword && <Badge tone="warning">كلمة سر مؤقتة</Badge>}
              </div>
              <div className="truncate text-xs text-muted">
                <bdi dir="ltr">{u.email}</bdi> · {u.lastLoginAt ? `آخر دخول ${formatDate(u.lastLoginAt)}` : 'لم يدخل بعد'}
              </div>
            </div>
            <IconButton label={`كلمة سر مؤقتة جديدة لـ ${u.email}`} onClick={() => startReset(u)}>
              <KeyRound className="size-4" />
            </IconButton>
            <IconButton
              label={u.isActive ? `إيقاف ${u.email}` : `تفعيل ${u.email}`}
              tone={u.isActive ? 'danger' : 'muted'}
              onClick={() => void toggle.mutateAsync(u).catch(() => undefined)}
            >
              {u.isActive ? <Ban className="size-4" /> : <Check className="size-4" />}
            </IconButton>
          </div>
        ))}
        {users.length === 0 && !error && <EmptyState compact text="لا توجد حسابات للعميل على البوابة بعد." />}
      </div>

      <Drawer
        open={adding}
        onClose={() => setAdding(false)}
        title="حساب جديد على بوابة العملاء"
        subtitle="يدخل العميل بالإيميل وكلمة السر المؤقتة، ويغيّرها أول مرة"
        footer={
          !given && (
            <div className="flex justify-end gap-2">
              <Button variant="ghost" onClick={() => setAdding(false)}>
                إلغاء
              </Button>
              <Button
                loading={create.isPending}
                disabled={name.trim().length < 2 || !email.includes('@') || password.length < 8}
                onClick={() =>
                  create.mutateAsync(undefined).then(
                    () => setGiven({ email: email.trim().toLowerCase(), password }),
                    () => undefined,
                  )
                }
              >
                إنشاء الحساب
              </Button>
            </div>
          )
        }
      >
        {given ? (
          <Given {...given} onClose={() => setAdding(false)} />
        ) : (
          <div className="space-y-3">
            <TextField label="اسم صاحب الحساب" value={name} onChange={(e) => setName(e.target.value)} />
            <TextField label="الإيميل" type="email" dir="ltr" value={email} onChange={(e) => setEmail(e.target.value)} />
            <TextField label="كلمة سر مؤقتة" dir="ltr" value={password} onChange={(e) => setPassword(e.target.value)} hint="8 أحرف على الأقل فيها حروف وأرقام" />
            {create.error ? <ErrorBox error={create.error} /> : null}
          </div>
        )}
      </Drawer>

      <Drawer
        open={!!resetting}
        onClose={() => setResetting(null)}
        title={`كلمة سر مؤقتة جديدة · ${resetting?.email ?? ''}`}
        subtitle="يخرج من البوابة فورًا، ويدخل بها ثم يغيّرها"
        footer={
          !given && (
            <div className="flex justify-end gap-2">
              <Button variant="ghost" onClick={() => setResetting(null)}>
                إلغاء
              </Button>
              <Button
                loading={reset.isPending}
                disabled={password.length < 8}
                onClick={() =>
                  resetting &&
                  reset.mutateAsync(resetting).then(
                    () => setGiven({ email: resetting.email, password }),
                    () => undefined,
                  )
                }
              >
                تعيين
              </Button>
            </div>
          )
        }
      >
        {given ? (
          <Given {...given} onClose={() => setResetting(null)} />
        ) : (
          <div className="space-y-3">
            <TextField label="كلمة سر مؤقتة" dir="ltr" value={password} onChange={(e) => setPassword(e.target.value)} />
            {reset.error ? <ErrorBox error={reset.error} /> : null}
          </div>
        )}
      </Drawer>
    </section>
  );
}

/** What to hand to the client, once: where, the email and the temporary password. */
function Given({ email, password, onClose }: { email: string; password: string; onClose: () => void }) {
  const text = `بوابة عملاء HAMMER LINE\n${window.location.origin}\nالإيميل: ${email}\nكلمة السر المؤقتة: ${password}`;
  return (
    <div className="space-y-3">
      <p className="text-sm">سلّم العميل هذه البيانات (تظهر مرة واحدة)، وسيطلب منه النظام تغيير كلمة السر أول دخول:</p>
      <pre dir="ltr" className="rounded-xl bg-surface-2 p-3 text-sm whitespace-pre-wrap">
        {text}
      </pre>
      <div className="flex justify-end gap-2">
        <Button variant="ghost" onClick={() => void navigator.clipboard?.writeText(text)}>
          نسخ
        </Button>
        <Button onClick={onClose}>تم</Button>
      </div>
    </div>
  );
}
