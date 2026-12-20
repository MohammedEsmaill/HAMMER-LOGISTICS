import { useQueryClient } from '@tanstack/react-query';
import { CreditCard, Landmark, Pencil, Plus, Trash2, Wallet } from 'lucide-react';
import { motion } from 'motion/react';
import { useState } from 'react';
import { useNavigate } from 'react-router';
import { ReportButton } from '@/components/report/ReportButton';
import type { TableReport } from '@/components/report/table-report';
import { useAuth } from '@/auth/auth-context';
import { Button } from '@/components/ui/Button';
import { ErrorBox } from '@/components/ui/ErrorBox';
import { Badge, IconButton, PageHeader } from '@/components/ui/misc';
import { AccountDrawer } from './AccountDrawers';
import { PayeesSection } from './PayeesSection';
import { FormTabs } from '../shipments/FormTabs';
import { OwnersTab, SistersTab } from './TreasuryParties';
import { useParties } from './parties-api';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { CURRENCIES, financeApi, financeKeys, money, useAccounts, type Currency, type MoneyAccount } from './api';

function AccountCard({
  account,
  onOpen,
  onEdit,
  onDelete,
  index,
}: {
  account: MoneyAccount;
  onOpen: () => void;
  onEdit?: () => void;
  onDelete?: () => void;
  index: number;
}) {
  const Icon = account.type === 'CASH' ? Wallet : account.type === 'CARD' ? CreditCard : Landmark;
  return (
    <motion.div
      role="link"
      tabIndex={0}
      onClick={onOpen}
      onKeyDown={(e) => e.key === 'Enter' && onOpen()}
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: index * 0.04 }}
      whileHover={{ y: -3 }}
      className={`card focus-ring relative cursor-pointer space-y-3 overflow-hidden p-4 ${account.isActive ? '' : 'opacity-60'}`}
    >
      {account.type === 'CASH' && <div className="pointer-events-none absolute -top-10 -left-10 size-32 rounded-full bg-gold/10 blur-2xl" />}
      <div className="flex items-start gap-3">
        <span className={`grid size-10 shrink-0 place-items-center rounded-xl ${account.type === 'CASH' ? 'gold-fill' : 'bg-gold/10 text-gold'}`}>
          <Icon className="size-5" />
        </span>
        <div className="min-w-0 flex-1">
          <div className="truncate font-bold">{account.name}</div>
          <div className="truncate text-xs text-muted" dir={account.accountNumber ? 'ltr' : undefined} style={{ textAlign: 'right' }}>
            {account.type === 'CASH' ? 'خزنة' : account.type === 'CARD' ? `فيزا${account.holderClearer || account.holderEmployee ? ` ${(account.holderClearer ?? account.holderEmployee)!.fullName}` : ''} · ${account.bankName} · ${account.accountNumber ?? ''}${account.lowBalanceAlerted ? ' · تحتاج تغذية' : ''}` : `${account.bankName} · ${account.accountNumber}`}
          </div>
        </div>
        {!account.isActive && <Badge tone="muted">موقوف</Badge>}
        {onEdit && (
          <IconButton label={`تعديل ${account.name}`} onClick={onEdit}>
            <Pencil className="size-4" />
          </IconButton>
        )}
        {onDelete && account.type !== 'CASH' && (
          <IconButton label={`مسح ${account.name}`} tone="danger" onClick={onDelete}>
            <Trash2 className="size-4" />
          </IconButton>
        )}
      </div>
      {account.balance === null ? null : account.ownership === 'PERSONAL' ? (
        <div className="text-sm text-muted">
          حساب شخصي لـ <b className="text-ink">{account.ownerParty?.name}</b> · قناة دفع فقط، ليس له رصيد
        </div>
      ) : (
        <div className="text-2xl font-bold tracking-tight" dir="ltr" style={{ textAlign: 'right' }}>
          {money(account.balance, account.currency)}
        </div>
      )}
    </motion.div>
  );
}

/**
 * Every cash box and bank account with its balance, by currency. A card opens the
 * account's page; only the CEO adds or edits accounts. Money is recorded in the journal.
 */
export default function TreasuryPage() {
  const { can } = useAuth();
  const navigate = useNavigate();
  const { data: accounts = [], isLoading, error } = useAccounts();
  const [editing, setEditing] = useState<MoneyAccount | null>(null);
  const [accountOpen, setAccountOpen] = useState(false);
  const [deleting, setDeleting] = useState<MoneyAccount | null>(null);
  const queryClient = useQueryClient();
  const manage = can('finance.accounts.manage');
  // the owners' and the sister companies' (internal accounts), apart from ours
  const { data: parties = [] } = useParties();
  const [tab, setTab] = useState<'ours' | 'owners' | 'sisters' | 'payees'>('ours');

  // owners' personal accounts are payment channels: apart, and out of the totals
  const personal = accounts.filter((a) => a.ownership === 'PERSONAL');
  // who only sets the accounts up (the moderator) sees no figures and no statements
  const figures = accounts.every((a) => a.balance !== null);
  const byCurrency = (['EGP', 'USD'] as Currency[]).map((c) => {
    const list = accounts.filter((a) => a.currency === c && a.ownership !== 'PERSONAL');
    const total = list.reduce((s, a) => s + Number(a.balance), 0);
    return { currency: c, list, total };
  });

  const report = (): TableReport => ({
    title: 'تقرير أرصدة الخزن والحسابات البنكية',
    filters: [`الأرصدة حتى ${new Date().toLocaleDateString('en-GB')}`],
    summary: byCurrency.map((c) => ({ label: `الإجمالي بال${CURRENCIES[c.currency].label}`, value: money(c.total, c.currency) })),
    signatures: true,
    sections: byCurrency
      .filter((c) => c.list.length)
      .map((c) => ({
        title: CURRENCIES[c.currency].label,
        columns: [
          { header: 'الحساب', width: 26 },
          { header: 'النوع', width: 10 },
          { header: 'البنك / رقم الحساب', width: 28 },
          { header: 'الحالة', width: 9 },
          { header: 'الرصيد', kind: 'money' as const, width: 17 },
        ],
        rows: c.list.map((a) => [
          a.name,
          a.type === 'CASH' ? 'خزنة' : a.type === 'CARD' ? 'فيزا' : 'بنك',
          a.type === 'CASH' ? '' : `${a.bankName} · ${a.accountNumber}`,
          a.isActive ? 'نشط' : 'موقوف',
          a.balance,
        ]),
        totals: [['الإجمالي', '', '', '', c.total]],
      })),
  });

  return (
    <>
      <PageHeader
        title="الخزن والحسابات البنكية"
        actions={
          <>
            {figures && accounts.length > 0 && <ReportButton build={report} />}
            {manage && (
              <Button
                className="page-primary"
                icon={<Plus className="size-4" />}
                onClick={() => {
                  setEditing(null);
                  setAccountOpen(true);
                }}
              >
                حساب بنكي / فيزا
              </Button>
            )}
          </>
        }
      />
      {error ? <ErrorBox error={error} /> : null}
      {isLoading && <div className="h-40 rounded-2xl shimmer" />}

      {(() => {
        const owners = parties.filter((p) => p.kind === 'OWNER');
        const sisters = parties.filter((p) => p.kind === 'SISTER_COMPANY');
        const tabs = [
          { key: 'ours' as const, label: 'حساباتنا' },
          ...(owners.length || personal.length ? [{ key: 'owners' as const, label: 'حسابات الملاك', count: owners.length || personal.length }] : []),
          ...(sisters.length ? [{ key: 'sisters' as const, label: 'الشركات الشقيقة', count: sisters.length }] : []),
          { key: 'payees' as const, label: 'المستخلصون والمندوبون' },
        ];
        const shown = tabs.some((t) => t.key === tab) ? tab : 'ours';
        return (
          <div className="space-y-5">
            <FormTabs tabs={tabs} active={shown} onChange={setTab} layoutId="treasury-tab" />
            {shown === 'ours' && (
      <div className="space-y-6">
              {byCurrency.map(({ currency, list, total }) => (
                <section key={currency} className="space-y-3">
                  <div className="flex items-baseline justify-between">
                    <h2 className="text-lg font-bold">{CURRENCIES[currency].label}</h2>
                    <span className={`text-sm text-muted ${figures ? '' : 'hidden'}`}>
                      الإجمالي:{' '}
                      <b className="text-gold" dir="ltr">
                        {money(total, currency)}
                      </b>
                    </span>
                  </div>
                  <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                    {list.map((a, i) => (
                      <AccountCard
                        key={a.id}
                        account={a}
                        index={i}
                        onOpen={() => figures && navigate(`/treasury/${a.id}`)}
                        onEdit={
                          manage
                            ? () => {
                                setEditing(a);
                                setAccountOpen(true);
                              }
                            : undefined
                        }
                        onDelete={manage ? () => setDeleting(a) : undefined}
                      />
                    ))}
                  </div>
                </section>
              ))}
            </div>
            )}
            {shown === 'owners' && (
              <OwnersTab
                parties={parties}
                personal={personal}
                figures={figures}
                onEdit={
                  manage
                    ? (a) => {
                        setEditing(a);
                        setAccountOpen(true);
                      }
                    : undefined
                }
                onDelete={manage ? setDeleting : undefined}
              />
            )}
            {shown === 'sisters' && <SistersTab parties={parties} figures={figures} />}
            {shown === 'payees' && !isLoading && <PayeesSection empty="لا توجد حسابات للمستخلصين أو المندوبين." />}
          </div>
        );
      })()}

      <AccountDrawer account={editing} open={accountOpen} onClose={() => setAccountOpen(false)} />
      <ConfirmDialog
        open={!!deleting}
        title={deleting ? `مسح ${deleting.name}` : 'مسح الحساب'}
        message={
          deleting && Number(deleting.balance ?? 0) !== 0
            ? `رصيده ${money(deleting.balance, deleting.currency)}: يجب تحويله إلى حساب آخر أولاً.`
            : 'هل أنت متأكد؟ إذا كانت عليه حركات سابقة فسيختفي من القوائم وتبقى حركاته في اليوميات والتقارير.'
        }
        confirmLabel="مسح"
        onConfirm={() => financeApi.deleteAccount(deleting!.id).then(() => queryClient.invalidateQueries({ queryKey: financeKeys.all }))}
        onClose={() => setDeleting(null)}
      />
    </>
  );
}
