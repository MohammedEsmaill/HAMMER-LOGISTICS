import { toast } from 'sonner';
import { useAuth } from '@/auth/auth-context';
import { Button } from '@/components/ui/Button';
import { Switch } from '@/components/ui/misc';
import { SelectField } from '@/components/ui/SelectField';
import { sidebarEntries } from '@/layout/nav';
import { useSaveUi, useUiPrefs } from './ui-prefs';

/** «إعداداتي ← شاشاتي»: the start page, the tables' density, remembered filters, and a reset. */
export function MyScreens() {
  const { user, canAny } = useAuth();
  const prefs = useUiPrefs();
  const save = useSaveUi();
  const pages = [{ value: '/', label: 'الرئيسية' }, ...sidebarEntries(user?.roles ?? [], canAny).map((e) => ({ value: e.to, label: e.label }))];
  const unique = pages.filter((p, i) => pages.findIndex((x) => x.value === p.value) === i);
  const custom = Object.keys(prefs.columns).length + Object.keys(prefs.filters).length + prefs.favorites.length;
  return (
    <section className="card space-y-3 p-4">
      <h3 className="font-semibold text-gold">شاشاتي</h3>
      <SelectField label="الصفحة التي تفتح بعد الدخول" options={unique} value={prefs.startPage} onChange={(e) => save((p) => ({ ...p, startPage: e.target.value || '/' }))} />
      <div className="flex items-center gap-3 rounded-xl border border-line p-3 text-sm">
        <div className="flex-1">
          <b>جداول مضغوطة</b>
          <div className="text-xs text-muted">صفوف أقرب لبعضها، فيظهر عدد أكبر منها في الشاشة</div>
        </div>
        <Switch label="جداول مضغوطة" checked={prefs.density === 'compact'} onChange={(on) => save((p) => ({ ...p, density: on ? 'compact' : 'comfortable' }))} />
      </div>
      <div className="flex items-center gap-3 rounded-xl border border-line p-3 text-sm">
        <div className="flex-1">
          <b>تذكّر الفلاتر في كل صفحة</b>
          <div className="text-xs text-muted">تفتح القائمة بآخر فلاتر اخترتها فيها، و«مسح الفلاتر» يمسحها</div>
        </div>
        <Switch label="تذكّر الفلاتر" checked={prefs.rememberFilters} onChange={(on) => save((p) => ({ ...p, rememberFilters: on, filters: on ? p.filters : {} }))} />
      </div>
      <p className="text-xs text-muted">الأعمدة: من زر الأعمدة أعلى أي جدول (إخفاء وترتيب). المفضلة: ⭐ بجوار عنوان الصفحة.</p>
      <Button
        variant="ghost"
        disabled={!custom}
        onClick={() => {
          save((p) => ({ ...p, columns: {}, filters: {}, favorites: [] }));
          toast.success('رجعت الأعمدة والفلاتر والمفضلة كما كانت');
        }}
      >
        إعادة كل تخصيصاتي ({custom})
      </Button>
    </section>
  );
}
