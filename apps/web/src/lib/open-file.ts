import { toast } from 'sonner';
import { fetchFile } from './api-client';

export interface OpenFileTexts {
  failed: string;
  signIn: string;
  forbidden: string;
}

const ARABIC: OpenFileTexts = {
  failed: 'الملف غير متاح حالياً، حاول مرة أخرى',
  signIn: 'سجّل الدخول لفتح هذا الملف',
  forbidden: 'ليس لديك صلاحية لفتح هذا الملف',
};

/**
 * Opens a stored file in a new tab. Files kept by this server (/api/files/…) are fetched
 * first with the user's token (the server checks who may see them) and the tunnel header;
 * outside links open as they are.
 */
export async function openFile(url: string, texts: OpenFileTexts = ARABIC) {
  if (!url.startsWith('/api/')) {
    window.open(url, '_blank', 'noopener');
    return;
  }
  // opened before the wait, so the browser does not block it as a popup
  const tab = window.open('', '_blank');
  try {
    const res = await fetchFile(url);
    if (!res.ok) {
      tab?.close();
      toast.error(res.status === 401 ? texts.signIn : res.status === 403 ? texts.forbidden : texts.failed);
      return;
    }
    const link = URL.createObjectURL(await res.blob());
    if (tab) tab.location.href = link;
    else window.open(link, '_blank');
    setTimeout(() => URL.revokeObjectURL(link), 60_000);
  } catch {
    tab?.close();
    toast.error(texts.failed);
  }
}

/** A link's click: a file of this server opens through openFile; another link as it is. */
export function openFileLink(e: { preventDefault: () => void }, url: string, texts?: OpenFileTexts) {
  if (!url.startsWith('/api/')) return;
  e.preventDefault();
  void openFile(url, texts);
}
