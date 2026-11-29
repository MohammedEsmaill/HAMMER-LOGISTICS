import { useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowDown, ArrowUp, Plus, Trash2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useAuth } from '@/auth/auth-context';
import { Button } from '@/components/ui/Button';
import { IconButton } from '@/components/ui/misc';
import { SelectField } from '@/components/ui/SelectField';
import { api } from '@/lib/api-client';
import { toastError } from '@/lib/mutations';
import { toast } from 'sonner';
import { useLookup } from './api';

interface Rule {
  direction: 'IMPORT' | 'EXPORT' | '';
  mode: 'SEA' | 'AIR' | '';
  loadType: 'FCL' | 'LCL' | '';
  portGroup: string;
  supplierId: number | '';
}

const ANY = 'أي';

/**
 * Which transport supplier trucks a shipment: the rules in order, the first that matches
 * (an empty condition matches anything). The operation team may pick another on a shipment.
 */
export function TransportRulesTab() {
  const { can } = useAuth();
  const manage = can('lookups.manage');
  const qc = useQueryClient();
  const { data: suppliers = [] } = useLookup('transport-suppliers');
  const { data: groups = [] } = useQuery({ queryKey: ['transport-rules', 'groups'], queryFn: () => api.get<string[]>('/transport-rules/groups') });
  const { data: saved } = useQuery({
    queryKey: ['transport-rules'],
    queryFn: () =>
      api.get<{ direction: Rule['direction'] | null; mode: Rule['mode'] | null; loadType: Rule['loadType'] | null; portGroup: string | null; supplierId: number }[]>(
        '/transport-rules',
      ),
  });
  const [rules, setRules] = useState<Rule[]>([]);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (saved) setRules(saved.map((r) => ({ direction: r.direction ?? '', mode: r.mode ?? '', loadType: r.loadType ?? '', portGroup: r.portGroup ?? '', supplierId: r.supplierId })));
  }, [saved]);

  const patch = (i: number, p: Partial<Rule>) => setRules((rs) => rs.map((r, j) => (j === i ? { ...r, ...p } : r)));
  const move = (i: number, by: -1 | 1) =>
    setRules((rs) => {
      const next = [...rs];
      [next[i], next[i + by]] = [next[i + by], next[i]];
      return next;
    });
  const save = async () => {
    if (rules.some((r) => !r.supplierId)) return toast.error('اختار المورد في كل سطر');
    setBusy(true);
    try {
      await api.put('/transport-rules', {
        rules: rules.map((r) => ({
          direction: r.direction || null,
          mode: r.mode || null,
          loadType: r.loadType || null,
          portGroup: r.portGroup || null,
          supplierId: Number(r.supplierId),
        })),
      });
      await qc.invalidateQueries({ queryKey: ['transport-rules'] });
      toast.success('اتحفظت قوانين مورد النقل');
    } catch (e) {
      toastError(e);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-3">
      <p className="text-sm text-muted">بالترتيب: أول سطر ينطبق على الشحنة هو اللي بيختار المورد. «أي» يعني أي قيمة.</p>
      {rules.map((r, i) => (
        <div key={i} className="card grid items-end gap-3 p-3 sm:grid-cols-[3rem_repeat(4,minmax(0,1fr))_minmax(0,1.6fr)_auto]">
          <div className="pb-3 text-center font-bold text-gold">{i + 1}</div>
          <SelectField
            label="الاتجاه"
            placeholder={ANY}
            disabled={!manage}
            options={[
              { value: 'IMPORT', label: 'وارد' },
              { value: 'EXPORT', label: 'صادر' },
            ]}
            value={r.direction}
            onChange={(e) => patch(i, { direction: e.target.value as Rule['direction'] })}
          />
          <SelectField
            label="النوع"
            placeholder={ANY}
            disabled={!manage}
            options={[
              { value: 'SEA', label: 'بحري' },
              { value: 'AIR', label: 'جوي' },
            ]}
            value={r.mode}
            onChange={(e) => patch(i, { mode: e.target.value as Rule['mode'] })}
          />
          <SelectField
            label="الحمولة"
            placeholder={ANY}
            disabled={!manage}
            options={[
              { value: 'FCL', label: 'FCL' },
              { value: 'LCL', label: 'LCL' },
            ]}
            value={r.loadType}
            onChange={(e) => patch(i, { loadType: e.target.value as Rule['loadType'] })}
          />
          <SelectField
            label="مجموعة الميناء"
            placeholder={ANY}
            disabled={!manage}
            options={[...new Set([...groups, ...(r.portGroup ? [r.portGroup] : [])])].map((g) => ({ value: g, label: g }))}
            value={r.portGroup}
            onChange={(e) => patch(i, { portGroup: e.target.value })}
          />
          <SelectField
            label="المورد"
            disabled={!manage}
            options={suppliers.map((s) => ({ value: s.id, label: s.name }))}
            value={r.supplierId}
            onChange={(e) => patch(i, { supplierId: e.target.value ? Number(e.target.value) : '' })}
          />
          {manage && (
            <div className="flex pb-1">
              <IconButton label="لفوق" onClick={() => i > 0 && move(i, -1)}>
                <ArrowUp className="size-4" />
              </IconButton>
              <IconButton label="لتحت" onClick={() => i < rules.length - 1 && move(i, 1)}>
                <ArrowDown className="size-4" />
              </IconButton>
              <IconButton label="شيل السطر" tone="danger" onClick={() => setRules((rs) => rs.filter((_, j) => j !== i))}>
                <Trash2 className="size-4" />
              </IconButton>
            </div>
          )}
        </div>
      ))}
      {manage && (
        <div className="flex justify-between">
          <Button
            variant="ghost"
            icon={<Plus className="size-4" />}
            onClick={() => setRules((rs) => [...rs, { direction: '', mode: '', loadType: '', portGroup: '', supplierId: '' }])}
          >
            سطر
          </Button>
          <Button loading={busy} onClick={save}>
            حفظ
          </Button>
        </div>
      )}
    </div>
  );
}
