import { Pencil, Plus, Trash2 } from 'lucide-react';
import { useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { useEffect, useState } from 'react';
import { useAuth } from '@/auth/auth-context';
import { Button } from '@/components/ui/Button';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { DataTable, type Column } from '@/components/ui/DataTable';
import { Drawer } from '@/components/ui/Drawer';
import { ErrorBox } from '@/components/ui/ErrorBox';
import { Badge, IconButton, Switch } from '@/components/ui/misc';
import { TextField } from '@/components/ui/TextField';
import { useAction } from '@/lib/mutations';
import { financeKeys, money } from '../finance/api';
import { pricesApi, REGIMES, usePrices, type FeeRate, type SettlementItem, type SettlementItemKind } from '../finance/prices-api';

export type PriceTab = 'fee-rates' | 'settlement-receipts' | 'customs-offers';

/** The two lists of the clearer's settlement: receipts with their number, and the customs offers. */
const ITEM_LISTS: Record<Exclude<PriceTab, 'fee-rates'>, { kind: SettlementItemKind; title: string; hint: string; singular: string }> = {
  'settlement-receipts': {
    kind: 'RECEIPT',
    title: 'إيصالات تصفية المستخلص',
    hint: 'يُكتب رقم الإيصال إلزامياً عند التصفية، ويذهب البند إلى فاتورة STATEMENT.',
    singular: 'إيصال',
  },
  'customs-offers': {
    kind: 'OFFER',
    title: 'العروض الرقابية الجمركية',
    hint: 'بدون رقم إيصال، ويذهب العرض إلى بيان السعر (أو إلى CLEARANCE للمصنع الضريبي الخاص).',
    singular: 'عرض',
  },
};

const validMoney = (v: string) => /^\d+(\.\d{1,2})?$/.test(v.trim()) && Number(v) > 0;

function FeeRateDrawer({ rate, onClose }: { rate: FeeRate | null; onClose: () => void }) {
  const [first, setFirst] = useState('');
  const [extra, setExtra] = useState('');
  const [problem, setProblem] = useState('');
  const save = useAction(() => pricesApi.updateFeeRate(rate!.regime, { firstContainer: Number(first), extraContainer: Number(extra) }), {
    success: 'تم حفظ الأسعار',
    invalidate: [financeKeys.all],
  });
  useEffect(() => {
    if (!rate) return;
    setFirst(String(Number(rate.firstContainer)));
    setExtra(String(Number(rate.extraContainer)));
    setProblem('');
    save.reset();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- reset when it opens
  }, [rate]);
  const submit = () => {
    if (!validMoney(first) || !validMoney(extra)) return setProblem('أدخل مبالغ صحيحة أكبر من صفر');
    setProblem('');
    save.mutateAsync(undefined).then(onClose, () => undefined);
  };
  return (
    <Drawer
      open={!!rate}
      onClose={onClose}
      title={rate ? `أتعاب المستخلص · ${REGIMES[rate.regime]}` : ''}
      footer={
        <div className="flex justify-end gap-2">
          <Button variant="ghost" onClick={onClose}>
            إلغاء
          </Button>
          <Button loading={save.isPending} onClick={submit}>
            حفظ
          </Button>
        </div>
      }
    >
      <div className="space-y-4">
        <TextField label="مصاريف تخليص حاوية 20 / 40" type="number" step="0.01" min="0.01" dir="ltr" value={first} onChange={(e) => setFirst(e.target.value)} />
        <TextField label="مصاريف الحاوية الإضافية" type="number" step="0.01" min="0.01" dir="ltr" value={extra} onChange={(e) => setExtra(e.target.value)} />
        {problem && (
          <p role="alert" className="text-sm text-danger">
            {problem}
          </p>
        )}
        {save.error ? <ErrorBox error={save.error} /> : null}
      </div>
    </Drawer>
  );
}

function ItemDrawer({ item, kind, open, onClose }: { item: SettlementItem | null; kind: SettlementItemKind; open: boolean; onClose: () => void }) {
  const [name, setName] = useState('');
  const [price, setPrice] = useState('');
  const [perContainer, setPerContainer] = useState(false);
  const [active, setActive] = useState(true);
  const [problem, setProblem] = useState('');
  const save = useAction(
    () =>
      item
        ? pricesApi.updateItem(item.id, { name: name.trim(), price: Number(price), perContainer, isActive: active })
        : pricesApi.createItem({ name: name.trim(), price: Number(price), perContainer, kind }),
    { success: item ? 'تم حفظ البند' : 'تمت إضافة البند', invalidate: [financeKeys.all] },
  );
  useEffect(() => {
    if (!open) return;
    setName(item?.name ?? '');
    setPrice(item ? String(Number(item.price)) : '');
    setPerContainer(item?.perContainer ?? false);
    setActive(item?.isActive ?? true);
    setProblem('');
    save.reset();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- reset when it opens
  }, [open, item]);
  const submit = () => {
    if (name.trim().length < 2) return setProblem('أدخل اسم البند');
    if (!validMoney(price)) return setProblem('أدخل سعراً صحيحاً أكبر من صفر');
    setProblem('');
    save.mutateAsync(undefined).then(onClose, () => undefined);
  };
  return (
    <Drawer
      open={open}
      onClose={onClose}
      title={item ? `تعديل ${item.name}` : kind === 'RECEIPT' ? 'إيصال جديد' : 'عرض جديد'}
      footer={
        <div className="flex justify-end gap-2">
          <Button variant="ghost" onClick={onClose}>
            إلغاء
          </Button>
          <Button loading={save.isPending} onClick={submit}>
            حفظ
          </Button>
        </div>
      }
    >
      <div className="space-y-4">
        <TextField label="البند" maxLength={100} value={name} onChange={(e) => setName(e.target.value)} />
        <TextField label="السعر" type="number" step="0.01" min="0.01" dir="ltr" value={price} onChange={(e) => setPrice(e.target.value)} />
        <label className="flex items-center justify-between rounded-xl border border-line p-3">
          <span className="font-semibold">السعر للحاوية</span>
          <Switch checked={perContainer} onChange={setPerContainer} label="السعر للحاوية" />
        </label>
        {item && (
          <label className="flex items-center justify-between rounded-xl border border-line p-3">
            <span className="font-semibold">البند نشط</span>
            <Switch checked={active} onChange={setActive} label="البند نشط" />
          </label>
        )}
        {problem && (
          <p role="alert" className="text-sm text-danger">
            {problem}
          </p>
        )}
        {save.error ? <ErrorBox error={save.error} /> : null}
      </div>
    </Drawer>
  );
}

/** The price lists in the lookups screen: everyone with access reads them, the CEO sets them. */
export function PriceListsTab({ tab }: { tab: PriceTab }) {
  const { can } = useAuth();
  const manage = can('finance.prices.manage');
  const { data, isLoading, error } = usePrices();
  const [rate, setRate] = useState<FeeRate | null>(null);
  const [item, setItem] = useState<SettlementItem | null>(null);
  const [itemOpen, setItemOpen] = useState(false);
  const [removing, setRemoving] = useState<SettlementItem | null>(null);
  const queryClient = useQueryClient();

  if (tab === 'fee-rates') {
    const columns: Column<FeeRate>[] = [
      { header: 'النظام الجمركي', cell: (r) => <span className="font-semibold">{REGIMES[r.regime]}</span> },
      { header: 'مصاريف تخليص حاوية 20 / 40', cell: (r) => <b dir="ltr">{money(r.firstContainer, 'EGP')}</b> },
      { header: 'مصاريف الحاوية الإضافية', cell: (r) => <b dir="ltr">{money(r.extraContainer, 'EGP')}</b> },
      ...(manage
        ? [
            {
              header: '',
              className: 'w-0',
              cell: (r: FeeRate) => (
                <IconButton label={`تعديل ${REGIMES[r.regime]}`} onClick={() => setRate(r)}>
                  <Pencil className="size-4" />
                </IconButton>
              ),
            },
          ]
        : []),
    ];
    return (
      <div className="space-y-3">
        <h3 className="font-bold">وارد بحري · ميناء الإسكندرية والدخيلة</h3>
        <DataTable columns={columns} rows={data?.feeRates} rowKey={(r) => r.regime} loading={isLoading} error={error} />
        <FeeRateDrawer rate={rate} onClose={() => setRate(null)} />
      </div>
    );
  }

  const list = ITEM_LISTS[tab];
  const columns: Column<SettlementItem>[] = [
    { header: 'م', className: 'w-0', cell: (i) => i.sortOrder },
    { header: list.singular === 'عرض' ? 'العرض' : 'الإيصال', cell: (i) => <span className="font-semibold">{i.name}</span> },
    {
      header: 'السعر',
      cell: (i) => (
        <span>
          <b dir="ltr">{money(i.price, 'EGP')}</b>
          {i.perContainer && <span className="ms-2 text-xs text-muted">للحاوية</span>}
        </span>
      ),
    },
    { header: 'الحالة', cell: (i) => <Badge tone={i.isActive ? 'success' : 'muted'}>{i.isActive ? 'نشط' : 'موقوف'}</Badge> },
    ...(manage
      ? [
          {
            header: '',
            className: 'w-0',
            cell: (i: SettlementItem) => (
              <IconButton
                label={`تعديل ${i.name}`}
                onClick={() => {
                  setItem(i);
                  setItemOpen(true);
                }}
              >
                <Pencil className="size-4" />
              </IconButton>
            ),
          },
          {
            header: '',
            className: 'w-0',
            cell: (i: SettlementItem) => (
              <IconButton label={`حذف ${i.name}`} onClick={() => setRemoving(i)}>
                <Trash2 className="size-4 text-danger" />
              </IconButton>
            ),
          },
        ]
      : []),
  ];
  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h3 className="font-bold">{list.title}</h3>
          <p className="text-sm text-muted">{list.hint}</p>
        </div>
        {manage && (
          <Button
            icon={<Plus className="size-4" />}
            onClick={() => {
              setItem(null);
              setItemOpen(true);
            }}
          >
            {list.singular} جديد
          </Button>
        )}
      </div>
      <DataTable
        columns={columns}
        rows={data?.items.filter((i) => i.kind === list.kind)}
        rowKey={(i) => i.id}
        loading={isLoading}
        error={error}
        empty={list.kind === 'RECEIPT' ? 'لا توجد إيصالات بعد. أضف الإيصالات ذات السعر الثابت.' : undefined}
      />
      <ItemDrawer item={item} kind={list.kind} open={itemOpen} onClose={() => setItemOpen(false)} />
      <ConfirmDialog
        open={!!removing}
        title={`حذف ${list.singular}`}
        message={
          removing && (
            <>
              سيُحذف «<b>{removing.name}</b>» نهائياً من القائمة.
              <br />
              إن كان قد استُخدم في أي حركة فلن يُحذف، ويمكنك إيقافه بدلاً من ذلك حتى يبقى في الكشوف القديمة.
            </>
          )
        }
        confirmLabel="حذف"
        onConfirm={async () => {
          await pricesApi.removeItem(removing!.id);
          toast.success('تم حذف البند');
          await queryClient.invalidateQueries({ queryKey: financeKeys.all });
        }}
        onClose={() => setRemoving(null)}
      />
    </div>
  );
}
