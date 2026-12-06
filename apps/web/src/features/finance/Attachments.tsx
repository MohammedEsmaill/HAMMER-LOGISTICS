import { personName } from '@/lib/format';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { ExternalLink, FileText, Paperclip, Trash2 } from 'lucide-react';
import { useRef, useState, type MouseEvent } from 'react';
import { toast } from 'sonner';
import { useAuth } from '@/auth/auth-context';
import { Button } from '@/components/ui/Button';
import { IconButton } from '@/components/ui/misc';
import { TextField } from '@/components/ui/TextField';
import { api, TUNNEL_HEADERS } from '@/lib/api-client';
import { toastError } from '@/lib/mutations';
import type { DocType } from './api';

const MAX_BYTES = 10 * 1024 * 1024;
const ACCEPT = 'application/pdf,.pdf,image/jpeg,image/png,.jpg,.jpeg,.png';
const okFile = (f: File) => /\.(pdf|jpe?g|png)$/i.test(f.name) && f.size <= MAX_BYTES;

interface Attachment {
  id: number;
  name: string;
  fileName: string;
  url: string;
  size: number;
  createdAt: string;
  uploadedBy: { id: number; email: string };
}

/** A file waiting to go up with a document that is not saved yet. */
export interface PendingFile {
  key: string;
  file: File;
  name: string;
}

const key = (type: DocType, id: number) => ['finance', 'attachments', type, id] as const;

export const uploadAttachment = (type: DocType, id: number, name: string, file: File) => {
  const form = new FormData();
  form.append('name', name);
  form.append('file', file);
  return api.upload<Attachment>(`/finance/attachments/${type}/${id}`, form);
};

/** The files picked before the document was saved, up once it has its id. */
export async function uploadPending(type: DocType, id: number, files: PendingFile[]) {
  for (const f of files) {
    try {
      await uploadAttachment(type, id, f.name.trim(), f.file);
    } catch (e) {
      toastError(e);
    }
  }
}

/** Files on the office computer open through fetch (the tunnel header); Cloudinary links directly. */
async function open(e: MouseEvent<HTMLAnchorElement>, url: string) {
  if (!url.startsWith('/api/')) return;
  e.preventDefault();
  const tab = window.open('', '_blank');
  try {
    const res = await fetch(url, { headers: TUNNEL_HEADERS });
    if (!res.ok) throw new Error(String(res.status));
    const link = URL.createObjectURL(await res.blob());
    if (tab) tab.location.href = link;
    setTimeout(() => URL.revokeObjectURL(link), 60_000);
  } catch {
    tab?.close();
    toast.error('الملف غير متاح حالياً، حاول مرة أخرى');
  }
}

function Picker({ onPick }: { onPick: (files: File[]) => void }) {
  const input = useRef<HTMLInputElement>(null);
  return (
    <>
      <button type="button" className="flex items-center gap-1 text-sm text-gold hover:underline" onClick={() => input.current?.click()}>
        <Paperclip className="size-4" /> إرفاق إيصال أو ملف
      </button>
      <input
        ref={input}
        type="file"
        multiple
        accept={ACCEPT}
        className="hidden"
        onChange={(e) => {
          const files = Array.from(e.target.files ?? []);
          const bad = files.filter((f) => !okFile(f));
          if (bad.length) toast.error(`غير مقبول: ${bad.map((f) => f.name).join('، ')} (PDF أو صورة، 10 MB كحد أقصى)`);
          onPick(files.filter(okFile));
          e.target.value = '';
        }}
      />
    </>
  );
}

/** Files picked for a document still being recorded: each with its own name. */
export function PendingAttachments({ value, onChange }: { value: PendingFile[]; onChange: (v: PendingFile[]) => void }) {
  return (
    <div className="space-y-2 rounded-xl border border-line p-3">
      <div className="text-sm font-semibold">المرفقات (اختياري)</div>
      {value.map((p) => (
        <div key={p.key} className="flex items-end gap-2">
          <TextField label={p.file.name} className="flex-1" value={p.name} onChange={(e) => onChange(value.map((x) => (x.key === p.key ? { ...x, name: e.target.value } : x)))} />
          <IconButton label={`إزالة ${p.file.name}`} tone="danger" onClick={() => onChange(value.filter((x) => x.key !== p.key))}>
            <Trash2 className="size-4" />
          </IconButton>
        </div>
      ))}
      <Picker
        onPick={(files) =>
          onChange([...value, ...files.map((file) => ({ key: `${file.name}-${Math.random()}`, file, name: file.name.replace(/\.(pdf|jpe?g|png)$/i, '') }))])
        }
      />
    </div>
  );
}

/** A saved document's files: open, add (any number, each with its name), remove. */
export function Attachments({ type, id, editable = true }: { type: DocType; id: number; editable?: boolean }) {
  const { user, can } = useAuth();
  const ownOnly = !user?.role.isSystem && !!user?.permissions.includes('records.own_only');
  const qc = useQueryClient();
  const { data: files = [] } = useQuery({ queryKey: key(type, id), queryFn: () => api.get<Attachment[]>(`/finance/attachments/${type}/${id}`) });
  const [pending, setPending] = useState<PendingFile[]>([]);
  const [busy, setBusy] = useState(false);
  const refresh = () => qc.invalidateQueries({ queryKey: key(type, id) });

  const send = async () => {
    if (pending.some((p) => p.name.trim().length < 2)) return toast.error('أدخل اسم كل مرفق');
    setBusy(true);
    await uploadPending(type, id, pending);
    setBusy(false);
    setPending([]);
    await refresh();
  };
  const remove = (a: Attachment) =>
    api
      .delete(`/finance/attachments/${type}/${id}/${a.id}`)
      .then(refresh)
      .catch(toastError);

  return (
    <div className="space-y-2 rounded-xl border border-line p-3">
      <div className="text-sm font-semibold">المرفقات</div>
      {!files.length && !pending.length && <div className="text-sm text-muted">لا توجد مرفقات</div>}
      {files.map((a) => (
        <div key={a.id} className="flex items-center gap-2 text-sm">
          <FileText className="size-4 shrink-0 text-danger" />
          <span className="min-w-0 flex-1 truncate">{a.name}</span>
          <span className="text-xs text-muted">{personName(a.uploadedBy)}</span>
          <a
            href={a.url}
            target="_blank"
            rel="noopener noreferrer"
            onClick={(e) => open(e, a.url)}
            className="rounded-lg p-1.5 text-muted hover:bg-gold/10 hover:text-gold"
            aria-label={`فتح ${a.name}`}
          >
            <ExternalLink className="size-4" />
          </a>
          {(a.uploadedBy.id === user?.id || (!ownOnly && (can('finance.approve') || can('finance.approved.edit')))) && (
            <IconButton label={`حذف ${a.name}`} tone="danger" onClick={() => remove(a)}>
              <Trash2 className="size-4" />
            </IconButton>
          )}
        </div>
      ))}
      {editable && (
        <>
          {pending.map((p) => (
            <div key={p.key} className="flex items-end gap-2">
              <TextField label={p.file.name} className="flex-1" value={p.name} onChange={(e) => setPending(pending.map((x) => (x.key === p.key ? { ...x, name: e.target.value } : x)))} />
              <IconButton label={`إزالة ${p.file.name}`} tone="danger" onClick={() => setPending(pending.filter((x) => x.key !== p.key))}>
                <Trash2 className="size-4" />
              </IconButton>
            </div>
          ))}
          <div className="flex items-center justify-between">
            <Picker
              onPick={(picked) =>
                setPending([...pending, ...picked.map((file) => ({ key: `${file.name}-${Math.random()}`, file, name: file.name.replace(/\.(pdf|jpe?g|png)$/i, '') }))])
              }
            />
            {pending.length > 0 && (
              <Button type="button" className="h-9 px-3 text-sm" loading={busy} onClick={send}>
                رفع {pending.length}
              </Button>
            )}
          </div>
        </>
      )}
    </div>
  );
}
