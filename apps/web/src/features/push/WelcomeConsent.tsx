import { BellRing, Cookie, MonitorDown } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { toast } from 'sonner';
import { useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@/auth/auth-context';
import { Button } from '@/components/ui/Button';
import { canInstall, currentEndpoint, enableHere, installApp, isInstalled, isIos, pushKeys, pushSupported } from './push';

const LATER_DAYS = 7;
const keyOf = (userId: number) => `hl.consent.${userId}`;

function read(userId: number): { done?: boolean; later?: number } {
  try {
    return JSON.parse(localStorage.getItem(keyOf(userId)) ?? '{}');
  } catch {
    return {};
  }
}
function write(userId: number, value: { done?: boolean; later?: number }) {
  try {
    localStorage.setItem(keyOf(userId), JSON.stringify(value));
  } catch {
    // a private window asks again next time
  }
}

/**
 * The first time an employee opens the system on a device: one window asking for what it
 * needs there. «سماح بالكل» turns the alerts on (the browser asks «سماح»), offers to install
 * it as an app, and shows what is kept on the device; «لاحقاً» asks again in a week.
 */
export function WelcomeConsent() {
  const { user } = useAuth();
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!user || user.accountType !== 'EMPLOYEE') return;
    const seen = read(user.id);
    if (seen.done || (seen.later && Date.now() - seen.later < LATER_DAYS * 86_400_000)) return;
    let live = true;
    // a device already on: nothing to ask
    void currentEndpoint().then((on) => {
      if (!live) return;
      if (on && Notification.permission === 'granted') write(user.id, { done: true });
      else setOpen(true);
    });
    return () => {
      live = false;
    };
  }, [user]);

  if (!user) return null;
  const later = () => {
    write(user.id, { later: Date.now() });
    setOpen(false);
  };
  const allowAll = async () => {
    setBusy(true);
    try {
      if (pushSupported()) {
        try {
          await enableHere();
          toast.success('تم تفعيل الإشعارات على هذا الجهاز');
          await qc.invalidateQueries({ queryKey: pushKeys.all });
        } catch (e) {
          toast.info((e as Error).message || 'لم تُفعَّل الإشعارات: يمكنك تفعيلها من «إعداداتي ← الإشعارات»');
        }
      }
      if (canInstall()) await installApp();
      write(user.id, { done: true });
      setOpen(false);
    } finally {
      setBusy(false);
    }
  };

  const items = [
    {
      icon: BellRing,
      title: 'الإشعارات',
      text: pushSupported()
        ? 'تنبيهات الجرس تصلك حتى والموقع مغلق (سيسألك المتصفح «سماح»)'
        : 'تعمل عند فتح الموقع من العنوان الآمن (https)؛ فعّلها لاحقًا من «إعداداتي ← الإشعارات»',
    },
    {
      icon: Cookie,
      title: 'ملفات تعريف الارتباط والتخزين',
      text: 'بقاء تسجيل الدخول، والوضع الليلي، وعدد الصفوف، وتذكّر اختياراتك على هذا الجهاز',
      essential: true,
    },
    {
      icon: MonitorDown,
      title: 'تثبيت كتطبيق',
      text: isInstalled()
        ? 'مثبَّت بالفعل على هذا الجهاز'
        : isIos()
          ? 'من Safari: «مشاركة» ثم «إضافة إلى الشاشة الرئيسية»، وافتحه من الأيقونة'
          : 'أيقونة على سطح المكتب أو الشاشة الرئيسية تفتح النظام مباشرة',
    },
  ];

  return createPortal(
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-[70] grid place-items-center p-4">
          <motion.div className="absolute inset-0 bg-black/60" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} />
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-labelledby="welcome-title"
            className="card relative w-full max-w-lg space-y-4 p-6"
            initial={{ opacity: 0, scale: 0.94, y: 10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96 }}
          >
            <div className="flex items-center gap-3">
              <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-gold/10 text-gold">
                <BellRing className="size-5" />
              </span>
              <div>
                <h3 id="welcome-title" className="text-lg font-bold">
                  أهلاً بك في HAMMER LINE
                </h3>
                <div className="text-xs text-muted">مرة واحدة على هذا الجهاز</div>
              </div>
            </div>
            <p className="text-sm text-muted">ليعمل النظام كاملًا على هذا الجهاز نحتاج إذنك في الآتي:</p>
            <div className="space-y-2">
              {items.map(({ icon: Icon, title, text, essential }) => (
                <div key={title} className="flex items-start gap-3 rounded-xl border border-line bg-surface-2/50 p-3 text-sm">
                  <Icon className="mt-0.5 size-5 shrink-0 text-gold" />
                  <div className="min-w-0 flex-1">
                    <b>{title}</b>
                    <div className="text-xs text-muted">{text}</div>
                  </div>
                  {essential && <span className="shrink-0 text-xs font-bold text-success">أساسية ✓</span>}
                </div>
              ))}
            </div>
            <div className="flex gap-2">
              <Button className="flex-1" loading={busy} onClick={allowAll}>
                سماح بالكل
              </Button>
              <Button className="flex-1" variant="ghost" disabled={busy} onClick={later}>
                لاحقاً
              </Button>
            </div>
            <p className="text-xs text-muted">«لاحقاً»: نسألك مرة أخرى بعد 7 أيام، ويمكنك التفعيل في أي وقت من «إعداداتي ← الإشعارات».</p>
          </motion.div>
        </div>
      )}
    </AnimatePresence>,
    document.body,
  );
}
