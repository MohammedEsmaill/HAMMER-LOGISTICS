import { Anchor, ExternalLink, FileText, Plane, Printer, Search } from 'lucide-react';
import { useMemo, useState, type MouseEvent } from 'react';
import { Link } from 'react-router';
import { toast } from 'sonner';
import { Drawer } from '@/components/ui/Drawer';
import { ErrorBox } from '@/components/ui/ErrorBox';
import { Spinner } from '@/components/ui/Spinner';
import { TUNNEL_HEADERS } from '@/lib/api-client';
import { amount, day, kindKey, stageName, useLang, useT } from './i18n';
import { usePortalShipment, usePortalShipments, type PortalShipment } from './portal-api';

/** Opens a document (a PDF on the system's own disk) in a new tab. */
async function openDocument(e: MouseEvent<HTMLAnchorElement>, url: string, failed: string) {
  if (!url.startsWith('/api/')) return;
  e.preventDefault();
  const tab = window.open('', '_blank');
  try {
    const res = await fetch(url, { headers: TUNNEL_HEADERS });
    if (!res.ok) throw new Error(String(res.status));
    const link = URL.createObjectURL(await res.blob());
    if (tab) tab.location.href = link;
    else window.open(link, '_blank');
    setTimeout(() => URL.revokeObjectURL(link), 60_000);
  } catch {
    tab?.close();
    toast.error(failed);
  }
}

const finished = (s: PortalShipment) => s.stageIndex >= s.stages.length - 1;

/** The shipment's stages as a line of dots: done, where it is, still to come. */
function Stages({ s }: { s: PortalShipment }) {
  const lang = useLang();
  return (
    <div>
      <div className="flex items-center gap-1" aria-hidden>
        {s.stages.map((st, i) => (
          <span key={st} className="flex flex-1 items-center gap-1">
            <span
              className={`size-2.5 shrink-0 rounded-full ${i < s.stageIndex ? 'bg-gold' : i === s.stageIndex ? 'bg-gold ring-4 ring-gold/25' : 'bg-line'}`}
              title={stageName(st, s.kind, lang)}
            />
            {i < s.stages.length - 1 && <span className={`h-0.5 flex-1 rounded ${i < s.stageIndex ? 'bg-gold' : 'bg-line'}`} />}
          </span>
        ))}
      </div>
      <div className="mt-1.5 text-sm font-semibold text-gold">{stageName(s.currentStage, s.kind, lang)}</div>
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="rounded-xl bg-surface-2/60 p-2.5">
      <div className="text-xs text-muted">{label}</div>
      <div className="mt-0.5 font-semibold break-words">{children || '—'}</div>
    </div>
  );
}

function ShipmentDrawer({ id, onClose }: { id: number | null; onClose: () => void }) {
  const t = useT();
  const lang = useLang();
  const { data: s, error } = usePortalShipment(id);
  return (
    <Drawer open={!!id} onClose={onClose} title={s ? s.fileNo : t('details')} subtitle={s ? t(kindKey(s.kind)) : undefined} width="max-w-2xl">
      {error ? <ErrorBox error={error} /> : null}
      {!s ? (
        <div className="grid place-items-center py-10 text-gold">
          <Spinner className="size-6" />
        </div>
      ) : (
        <div className="space-y-5">
          <Stages s={s} />
          <ol className="space-y-1 text-sm">
            {s.stages.map((st, i) => (
              <li key={st} className={`flex items-center gap-2 ${i <= s.stageIndex ? '' : 'text-muted'}`}>
                <span className={`size-2 rounded-full ${i <= s.stageIndex ? 'bg-gold' : 'bg-line'}`} />
                {stageName(st, s.kind, lang)}
              </li>
            ))}
          </ol>
          <div className="grid gap-2 sm:grid-cols-2">
            <Field label={t('factory')}>{s.factory.name}</Field>
            <Field label={t('commodity')}>{s.commodity}</Field>
            <Field label={t('bl')}>{(s.hblNumber || s.mblNumber) && <bdi dir="ltr">{s.hblNumber || s.mblNumber}</bdi>}</Field>
            <Field label={t('vessel')}>{s.vesselName}</Field>
            <Field label={t('from')}>{s.loadingPort?.name}</Field>
            <Field label={t('to')}>{s.dischargePort?.name}</Field>
            {s.direction === 'IMPORT' ? (
              <>
                <Field label={t('eta')}>{s.eta ? day(s.eta) : ''}</Field>
                <Field label={t('arrival')}>{s.arrivalDate ? day(s.arrivalDate) : ''}</Field>
                <Field label={t('release')}>{s.releaseDate ? day(s.releaseDate) : ''}</Field>
              </>
            ) : (
              <>
                <Field label={t('deliveredToPort')}>{s.deliveredToPortDate ? day(s.deliveredToPortDate) : ''}</Field>
                <Field label={t('shipped')}>{s.shippedDate ? day(s.shippedDate) : ''}</Field>
              </>
            )}
          </div>
          {s.containers.length > 0 && (
            <section>
              <h3 className="mb-2 font-bold">{t('containers')}</h3>
              <div className="flex flex-wrap gap-2">
                {s.containers.map((c, i) => (
                  <span key={i} className="rounded-lg border border-line px-2 py-1 text-sm" dir="ltr">
                    {c.containerNo || '—'} · {c.type}
                  </span>
                ))}
              </div>
            </section>
          )}
          {(['SHIPPING_AGENCY', 'SCANS'] as const).map((sec) => {
            const files = s.documents.filter((d) => d.section === sec);
            return (
              <section key={sec}>
                <h3 className="mb-2 font-bold">{t(sec)}</h3>
                {files.length === 0 ? (
                  <p className="text-sm text-muted">{t('noDocuments')}</p>
                ) : (
                  <div className="space-y-2">
                    {files.map((d) => (
                      <a
                        key={d.id}
                        href={d.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={(e) => void openDocument(e, d.url, t('fileUnavailable'))}
                        className="flex items-center gap-3 rounded-xl border border-line p-2.5 hover:border-gold/50"
                      >
                        <FileText className="size-4 text-danger" />
                        <span className="min-w-0 flex-1 truncate font-semibold">{d.name}</span>
                        <span className="text-xs text-muted">{day(d.createdAt)}</span>
                        <ExternalLink className="size-4 text-muted" />
                      </a>
                    ))}
                  </div>
                )}
              </section>
            );
          })}
          <section>
            <h3 className="mb-2 font-bold">{t('invoices')}</h3>
            {s.invoices.length === 0 ? (
              <p className="text-sm text-muted">{t('noInvoices')}</p>
            ) : (
              <div className="space-y-2">
                {s.invoices.map((i) => (
                  <Link
                    key={i.id}
                    to={`/print/invoices/${i.id}`}
                    target="_blank"
                    className="flex items-center gap-3 rounded-xl border border-line p-2.5 hover:border-gold/50"
                  >
                    <Printer className="size-4 text-gold" />
                    <bdi dir="ltr" className="font-semibold">
                      {i.invoiceNo}
                    </bdi>
                    <span className="text-xs text-muted">{i.type}</span>
                    <span className="ms-auto text-sm" dir="ltr">
                      {amount(i.total, i.currency, lang)}
                    </span>
                  </Link>
                ))}
              </div>
            )}
          </section>
        </div>
      )}
    </Drawer>
  );
}

/** «شحناتي»: every shipment of the client, its factories', with where it is now. */
export default function ShipmentsPage() {
  const t = useT();
  const { data = [], isLoading, error } = usePortalShipments();
  const [filter, setFilter] = useState<'all' | 'active' | 'done'>('active');
  const [q, setQ] = useState('');
  const [opened, setOpened] = useState<number | null>(null);
  const rows = useMemo(() => {
    const words = q.trim().toLowerCase();
    return data
      .filter((s) => filter === 'all' || (filter === 'done') === finished(s))
      .filter(
        (s) =>
          !words ||
          [s.fileNo, s.hblNumber ?? '', s.mblNumber ?? '', s.factory.name, ...s.containers.map((c) => c.containerNo ?? '')].some((x) =>
            x.toLowerCase().includes(words),
          ),
      );
  }, [data, filter, q]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <div className="flex gap-1 rounded-xl border border-line bg-surface p-1" role="tablist">
          {(['active', 'done', 'all'] as const).map((f) => (
            <button
              key={f}
              role="tab"
              aria-selected={filter === f}
              onClick={() => setFilter(f)}
              className={`rounded-lg px-3 py-1.5 text-sm font-semibold ${filter === f ? 'bg-gold/12 text-gold' : 'text-muted'}`}
            >
              {t(f)} <span className="ms-1 text-xs">{data.filter((s) => f === 'all' || (f === 'done') === finished(s)).length}</span>
            </button>
          ))}
        </div>
        <label className="relative ms-auto w-full sm:w-80">
          <Search className="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-muted" />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder={t('search')}
            aria-label={t('search')}
            className="focus-ring w-full rounded-xl border border-line bg-surface py-2 ps-9 pe-3 text-sm"
          />
        </label>
      </div>
      {error ? <ErrorBox error={error} /> : null}
      {isLoading ? (
        <div className="grid place-items-center py-16 text-gold">
          <Spinner className="size-7" />
        </div>
      ) : rows.length === 0 ? (
        <div className="card p-10 text-center text-muted">{t('noShipments')}</div>
      ) : (
        <div className="grid gap-3 md:grid-cols-2">
          {rows.map((s) => (
            <button key={s.id} type="button" onClick={() => setOpened(s.id)} className="card space-y-3 p-4 text-start transition hover:border-gold/50">
              <div className="flex items-start gap-3">
                <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-gold/10 text-gold">
                  {s.mode === 'AIR' ? <Plane className="size-5" /> : <Anchor className="size-5" />}
                </span>
                <div className="min-w-0 flex-1">
                  <div className="font-bold" dir="ltr">
                    {s.fileNo}
                  </div>
                  <div className="truncate text-xs text-muted">
                    {t(kindKey(s.kind))} · {s.factory.name}
                  </div>
                </div>
                <div className="text-end text-xs text-muted">
                  <div dir="ltr">{s.hblNumber || s.mblNumber || ''}</div>
                  {s.containers.length > 0 && <div>{s.containers.length} × {s.containers[0].type}</div>}
                </div>
              </div>
              <Stages s={s} />
              <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted">
                {s.direction === 'IMPORT' ? (
                  <>
                    {s.eta && !s.arrivalDate && (
                      <span>
                        {t('eta')}: {day(s.eta)}
                      </span>
                    )}
                    {s.arrivalDate && (
                      <span>
                        {t('arrival')}: {day(s.arrivalDate)}
                      </span>
                    )}
                    {s.releaseDate && (
                      <span>
                        {t('release')}: {day(s.releaseDate)}
                      </span>
                    )}
                  </>
                ) : (
                  s.shippedDate && (
                    <span>
                      {t('shipped')}: {day(s.shippedDate)}
                    </span>
                  )
                )}
              </div>
            </button>
          ))}
        </div>
      )}
      <ShipmentDrawer id={opened} onClose={() => setOpened(null)} />
    </div>
  );
}
