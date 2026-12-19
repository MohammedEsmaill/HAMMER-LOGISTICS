import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api-client';

export type PushGroup = 'SHIPMENTS' | 'NAFEZA' | 'CUSTODY' | 'FINANCE' | 'SYSTEM';
export interface PushPrefs {
  off: PushGroup[];
  quiet: { on: boolean; from: string; to: string };
  hideAmounts: boolean;
}
export interface PushDevice {
  id: number;
  label: string;
  endpoint: string;
  createdAt: string;
  lastSentAt: string | null;
}

export const PUSH_GROUPS: { key: PushGroup; label: string; hint: string }[] = [
  { key: 'SHIPMENTS', label: 'الشحنات', hint: 'شحنة جديدة، وصول قريب، متوقفة، الأيام المجانية تنتهي، مستندات ناقصة، مطلوب منك لإصدار الفواتير' },
  { key: 'NAFEZA', label: 'النافذة', hint: 'شحنة بحري جديدة، مرفقات متأخرة، معوق فات ميعاده، ACID يقترب من نهايته، اعتماد' },
  { key: 'CUSTODY', label: 'العهد وطلبات العهد', hint: 'طلب جديد، رُوجع، صُرف، عهدة مفتوحة من 20 يومًا' },
  { key: 'FINANCE', label: 'الحسابات والاعتمادات', hint: 'معاملات بانتظارك، إيداع بانتظار التأكيد، رفض، إلغاء، إيصال لم يُستلم' },
  { key: 'SYSTEM', label: 'النظام', hint: 'فشل النسخ الاحتياطي، مستند للشركة يقترب من نهايته' },
];

export const pushKeys = { all: ['push'] as const };
export const usePushDevices = () => useQuery({ queryKey: [...pushKeys.all, 'devices'], queryFn: () => api.get<PushDevice[]>('/push/devices') });
export const usePushPrefs = () => useQuery({ queryKey: [...pushKeys.all, 'prefs'], queryFn: () => api.get<PushPrefs>('/push/prefs') });

export const pushApi = {
  config: () => api.get<{ publicKey: string }>('/push/config'),
  subscribe: (input: { endpoint: string; p256dh: string; auth: string; label: string }) => api.post<PushDevice>('/push/devices', input),
  remove: (id: number) => api.delete(`/push/devices/${id}`),
  test: (id: number) => api.post<{ sent: boolean }>(`/push/devices/${id}/test`),
  setPrefs: (input: Partial<PushPrefs>) => api.put<PushPrefs>('/push/prefs', input),
};

/** Push works here: a secure address (https or localhost) and a browser that has it. */
export const pushSupported = () =>
  typeof window !== 'undefined' && window.isSecureContext && 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;

/** The service worker, registered once the app loads (it shows the pushes). */
export function registerWorker() {
  if (!pushSupported()) return;
  navigator.serviceWorker.register('/sw.js').catch(() => undefined);
}

const fromB64 = (s: string) => {
  const pad = '='.repeat((4 - (s.length % 4)) % 4);
  const raw = atob((s + pad).replace(/-/g, '+').replace(/_/g, '/'));
  return Uint8Array.from(raw, (c) => c.charCodeAt(0));
};
const toB64 = (buf: ArrayBuffer | null) =>
  buf
    ? btoa(String.fromCharCode(...new Uint8Array(buf)))
        .replace(/\+/g, '-')
        .replace(/\//g, '_')
        .replace(/=+$/, '')
    : '';

/** «Chrome · Windows», «Safari · iPhone»: how this device shows in «أجهزتي». */
export function deviceLabel() {
  const ua = navigator.userAgent;
  const browser = /Edg\//.test(ua) ? 'Edge' : /Chrome\//.test(ua) ? 'Chrome' : /Firefox\//.test(ua) ? 'Firefox' : /Safari\//.test(ua) ? 'Safari' : 'المتصفح';
  const os = /iPhone/.test(ua) ? 'iPhone' : /iPad/.test(ua) ? 'iPad' : /Android/.test(ua) ? 'Android' : /Windows/.test(ua) ? 'Windows' : /Mac OS/.test(ua) ? 'Mac' : 'جهاز';
  return `${browser} · ${os}`;
}

/** This browser's subscription, if it has one. */
export async function currentEndpoint(): Promise<string | null> {
  if (!pushSupported()) return null;
  const reg = await navigator.serviceWorker.getRegistration('/sw.js');
  const sub = await reg?.pushManager.getSubscription();
  return sub?.endpoint ?? null;
}

/** «تفعيل على هذا الجهاز»: asks the browser, subscribes, and tells the server. */
export async function enableHere() {
  const permission = await Notification.requestPermission();
  if (permission !== 'granted') throw new Error('رفض المتصفح الإشعارات: اسمح بها من إعدادات الموقع في المتصفح ثم حاول مرة أخرى');
  const reg = await navigator.serviceWorker.register('/sw.js');
  await navigator.serviceWorker.ready;
  const { publicKey } = await pushApi.config();
  const sub =
    (await reg.pushManager.getSubscription()) ??
    (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: fromB64(publicKey) }));
  return pushApi.subscribe({ endpoint: sub.endpoint, p256dh: toB64(sub.getKey('p256dh')), auth: toB64(sub.getKey('auth')), label: deviceLabel() });
}

/** The browser's «install this app» offer, kept until the user asks for it (Chrome / Edge). */
interface InstallPrompt extends Event {
  prompt: () => Promise<void>;
}
let installOffer: InstallPrompt | null = null;
if (typeof window !== 'undefined')
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    installOffer = e as InstallPrompt;
  });
export const canInstall = () => !!installOffer;
export async function installApp() {
  const offer = installOffer;
  installOffer = null;
  if (offer) await offer.prompt().catch(() => undefined);
}
export const isIos = () => typeof navigator !== 'undefined' && /iPhone|iPad/.test(navigator.userAgent);
export const isInstalled = () => typeof window !== 'undefined' && window.matchMedia('(display-mode: standalone)').matches;
