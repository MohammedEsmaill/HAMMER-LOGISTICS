import { useQueryClient } from '@tanstack/react-query';
import { BellRing, Monitor, Smartphone, Trash2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/Button';
import { ErrorBox } from '@/components/ui/ErrorBox';
import { PageHeader, Switch } from '@/components/ui/misc';
import { TextField } from '@/components/ui/TextField';
import { formatDate } from '@/lib/format';
import { toastError } from '@/lib/mutations';
import { MyScreens } from '@/features/me/MyScreens';
import { currentEndpoint, enableHere, pushApi, pushKeys, pushSupported, PUSH_GROUPS, usePushDevices, usePushPrefs, type PushPrefs } from './push';

const isPhone = (label: string) => /iPhone|iPad|Android/.test(label);
const ios = () => /iPhone|iPad/.test(navigator.userAgent);
const standalone = () => window.matchMedia('(display-mode: standalone)').matches;

/**
 * «إعداداتي ← الإشعارات»: the bell's alerts on this user's devices with the site closed.
 * Each device is turned on here once (the browser asks), then the groups, the quiet hours
 * and the amounts on the lock screen are this user's own choice.
 */
export default function NotificationSettingsPage() {
  const qc = useQueryClient();
  const { data: devices = [], error } = usePushDevices();
  const { data: prefs } = usePushPrefs();
  const [here, setHere] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const refresh = () => qc.invalidateQueries({ queryKey: pushKeys.all });

  useEffect(() => {
    void currentEndpoint().then(setHere);
  }, [devices.length]);

  const thisOn = !!here && devices.some((d) => d.endpoint === here);
  const save = async (patch: Partial<PushPrefs>) => {
    try {
      qc.setQueryData([...pushKeys.all, 'prefs'], await pushApi.setPrefs(patch));
    } catch (e) {
      toastError(e);
    }
  };
  const enable = async () => {
    setBusy(true);
    try {
      await enableHere();
      toast.success('تم تفعيل الإشعارات على هذا الجهاز');
      await refresh();
      setHere(await currentEndpoint());
    } catch (e) {
      toastError(e);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <PageHeader title="إعداداتي" />
      <MyScreens />
      <h3 className="pt-2 text-lg font-bold">الإشعارات على أجهزتي</h3>
      <p className="-mt-3 text-sm text-muted">تصلك تنبيهات الجرس 🔔 نفسها على الكمبيوتر أو الموبايل حتى والموقع مغلق، والضغط عليها يفتح صفحتها.</p>

      {!pushSupported() ? (
        <section className="card space-y-2 border-warning/40 bg-warning/5 p-4 text-sm">
          <b className="text-warning">الإشعارات لا تعمل من هذا العنوان أو هذا المتصفح</b>
          <p>افتح الموقع من العنوان الآمن (يبدأ بـ https) لا من عنوان الشبكة الداخلية (http://192.168…)، ومن Chrome أو Edge أو Safari حديث.</p>
          {ios() && <p>على الآيفون: من Safari اضغط «مشاركة» ثم «إضافة إلى الشاشة الرئيسية»، وافتح الموقع من الأيقونة، ثم فعّل من هنا (iOS 16.4 أو أحدث).</p>}
        </section>
      ) : thisOn ? (
        <section className="card flex items-center gap-3 border-success/40 bg-success/5 p-4 text-sm">
          <BellRing className="size-5 text-success" />
          <span className="flex-1">الإشعارات مفعّلة على هذا الجهاز.</span>
        </section>
      ) : (
        <section className="card space-y-2 border-gold/40 bg-gold/5 p-4 text-sm">
          <b>الإشعارات على هذا الجهاز غير مفعّلة</b>
          <p className="text-muted">فعّلها لتصلك حتى والموقع مغلق (سيسألك المتصفح «سماح»).</p>
          {ios() && !standalone() && <p className="text-warning">على الآيفون: أضف الموقع إلى الشاشة الرئيسية من Safari أولًا، وافتحه من الأيقونة.</p>}
          <Button icon={<BellRing className="size-4" />} loading={busy} onClick={enable}>
            تفعيل على هذا الجهاز
          </Button>
        </section>
      )}

      <section className="card space-y-2 p-4">
        <h3 className="font-semibold text-gold">أجهزتي</h3>
        {error ? <ErrorBox error={error} /> : null}
        {!devices.length && <p className="text-sm text-muted">لا يوجد جهاز مفعّل بعد.</p>}
        {devices.map((d) => (
          <div key={d.id} className="flex flex-wrap items-center gap-3 rounded-xl border border-line p-3 text-sm">
            {isPhone(d.label) ? <Smartphone className="size-5 text-muted" /> : <Monitor className="size-5 text-muted" />}
            <div className="min-w-0 flex-1">
              <b>{d.label}</b> {d.endpoint === here && <span className="text-xs text-gold">(هذا الجهاز)</span>}
              <div className="text-xs text-muted">آخر إشعار: {d.lastSentAt ? formatDate(d.lastSentAt) : 'لم يصله شيء بعد'}</div>
            </div>
            <Button
              variant="ghost"
              onClick={() =>
                pushApi.test(d.id).then(
                  (r) => (r.sent ? toast.success('أُرسلت تجربة إلى الجهاز') : toast.error('لم تصل التجربة: فعّل الجهاز من جديد')),
                  toastError,
                ).then(refresh)
              }
            >
              إرسال تجربة
            </Button>
            <Button variant="ghost" icon={<Trash2 className="size-4" />} onClick={() => pushApi.remove(d.id).then(refresh, toastError)}>
              إزالة
            </Button>
          </div>
        ))}
      </section>

      {prefs && (
        <section className="card space-y-2 p-4">
          <h3 className="font-semibold text-gold">ما يصلني والموقع مغلق</h3>
          {PUSH_GROUPS.map((g) => (
            <div key={g.key} className="flex items-center gap-3 rounded-xl border border-line p-3 text-sm">
              <div className="min-w-0 flex-1">
                <b>{g.label}</b>
                <div className="text-xs text-muted">{g.hint}</div>
              </div>
              <Switch
                label={g.label}
                checked={!prefs.off.includes(g.key)}
                onChange={(on) => save({ off: on ? prefs.off.filter((k) => k !== g.key) : [...prefs.off, g.key] })}
              />
            </div>
          ))}
          <p className="text-xs text-muted">«حركة النظام» (كل عملية تُسجَّل) لا تُرسل خارج الموقع.</p>

          <h3 className="pt-3 font-semibold text-gold">خيارات</h3>
          <div className="space-y-3 rounded-xl border border-line p-3 text-sm">
            <div className="flex items-center gap-3">
              <div className="flex-1">
                <b>ساعات الهدوء</b>
                <div className="text-xs text-muted">لا يصلك شيء خلالها، ويبقى التنبيه في الجرس</div>
              </div>
              <Switch label="ساعات الهدوء" checked={prefs.quiet.on} onChange={(on) => save({ quiet: { ...prefs.quiet, on } })} />
            </div>
            {prefs.quiet.on && (
              <div className="grid grid-cols-2 gap-3">
                <TextField label="من" type="time" value={prefs.quiet.from} onChange={(e) => e.target.value && save({ quiet: { ...prefs.quiet, from: e.target.value } })} />
                <TextField label="إلى" type="time" value={prefs.quiet.to} onChange={(e) => e.target.value && save({ quiet: { ...prefs.quiet, to: e.target.value } })} />
              </div>
            )}
          </div>
          <div className="flex items-center gap-3 rounded-xl border border-line p-3 text-sm">
            <div className="flex-1">
              <b>إخفاء المبالغ على شاشة القفل</b>
              <div className="text-xs text-muted">يظهر التنبيه بدون الأرقام (مثل «تحصيل جديد · ••• ج»)</div>
            </div>
            <Switch label="إخفاء المبالغ" checked={prefs.hideAmounts} onChange={(hideAmounts) => save({ hideAmounts })} />
          </div>
        </section>
      )}
    </div>
  );
}
