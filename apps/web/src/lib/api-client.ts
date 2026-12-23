import { ApiError } from './api-error';

/**
 * The access token lives in memory only (never localStorage), so a script on the page
 * cannot read it from storage. The refresh token is an httpOnly cookie the browser
 * sends to /api/auth by itself.
 */
let accessToken: string | null = null;
let refreshing: Promise<string | null> | null = null;
const expiredListeners = new Set<() => void>();

export function setAccessToken(token: string | null) {
  accessToken = token;
}

/** Called once when the session cannot be renewed (logged in elsewhere, deactivated…). */
export function onSessionExpired(listener: () => void): () => void {
  expiredListeners.add(listener);
  return () => expiredListeners.delete(listener);
}

type Query = Record<string, string | number | boolean | undefined | null>;

interface RequestOptions {
  body?: unknown;
  query?: Query;
  form?: FormData;
  signal?: AbortSignal;
  /** The body as a file (downloads). */
  blob?: boolean;
}

/**
 * When the API sits behind a free ngrok link (the web app on Vercel, the API on the
 * office computer), ngrok answers browser requests with a warning page unless asked
 * not to. Harmless everywhere else.
 */
export const TUNNEL_HEADERS: Record<string, string> = { 'ngrok-skip-browser-warning': '1' };

/**
 * A stored file (/api/files/…) with the signed-in user's token: the server opens it to
 * those who may see the record it belongs to. A stale token is renewed once.
 */
export async function fetchFile(url: string, retried = false): Promise<Response> {
  const headers: Record<string, string> = { ...TUNNEL_HEADERS };
  if (accessToken) headers.Authorization = `Bearer ${accessToken}`;
  const res = await fetch(url, { headers, credentials: 'same-origin' });
  if (res.status === 401 && !retried && (await refreshSession())) return fetchFile(url, true);
  return res;
}

/** One refresh at a time: parallel 401s all wait for the same renewal. */
export function refreshSession(): Promise<string | null> {
  refreshing ??= fetch('/api/auth/refresh', {
    method: 'POST',
    credentials: 'same-origin',
    headers: TUNNEL_HEADERS,
  })
    .then(async (res) => {
      if (!res.ok) return null;
      const { accessToken: token } = (await res.json()) as { accessToken: string };
      setAccessToken(token);
      return token;
    })
    .catch(() => null)
    .finally(() => {
      refreshing = null;
    });
  return refreshing;
}

async function request<T>(
  method: string,
  path: string,
  options: RequestOptions = {},
  retried = false,
): Promise<T> {
  const url = new URL(`/api${path}`, window.location.origin);
  for (const [key, value] of Object.entries(options.query ?? {})) {
    if (value !== undefined && value !== null && value !== '') {
      url.searchParams.set(key, String(value));
    }
  }
  const headers: Record<string, string> = { ...TUNNEL_HEADERS };
  if (accessToken) headers.Authorization = `Bearer ${accessToken}`;
  if (options.body !== undefined) headers['Content-Type'] = 'application/json';

  let res: Response;
  try {
    res = await fetch(url, {
      method,
      headers,
      credentials: 'same-origin',
      signal: options.signal,
      body: options.form ?? (options.body !== undefined ? JSON.stringify(options.body) : undefined),
    });
  } catch (error) {
    if ((error as Error).name === 'AbortError') throw error;
    throw ApiError.network();
  }

  const isAuthRoute = path.startsWith('/auth/login') || path.startsWith('/auth/refresh');
  if (res.status === 401 && !isAuthRoute && !retried) {
    const token = await refreshSession();
    if (token) return request<T>(method, path, options, true);
    expiredListeners.forEach((listener) => listener());
  }

  if (res.status === 204) return undefined as T;
  if (options.blob && res.ok) return (await res.blob()) as T;
  const body: unknown = await res.json().catch(() => undefined);
  if (!res.ok) {
    const error = ApiError.fromBody(res.status, body);
    // a question before saving (an entry like one recorded the same day, a container on
    // a recent shipment): asked once here for every form; «نعم» sends it again, confirmed
    const code = res.status === 409 && body && typeof body === 'object' ? (body as { code?: unknown }).code : undefined;
    const field = typeof code === 'string' ? QUESTIONS[code] : undefined;
    if (field && asker && options.body && typeof options.body === 'object') {
      if (await asker(code as string, error.messages[0])) {
        return request<T>(method, path, { ...options, body: { ...(options.body as object), [field]: true } }, retried);
      }
      throw new ApiError(400, ['لم يُحفظ شيء']);
    }
    throw error;
  }
  return body as T;
}

/** The API's questions answered for every form, and the field that confirms each. */
const QUESTIONS: Record<string, string> = {
  POSSIBLE_DUPLICATE: 'confirmDuplicate',
  CONTAINER_ELSEWHERE: 'confirmContainers',
  // a visa card funded above its cap: the CEO confirms
  CARD_OVER_MAX: 'confirmOverMax',
};

let asker: ((code: string, message: string) => Promise<boolean>) | null = null;

/** The dialog that answers the API's questions (one, mounted with the app). */
export function setQuestionAsker(ask: typeof asker) {
  asker = ask;
}

/**
 * A file sent with its progress (0 to 1) as it goes: fetch cannot tell, so through
 * XMLHttpRequest, with the same token, tunnel header and one renewal as request().
 */
export function uploadWithProgress<T>(
  path: string,
  form: FormData,
  onProgress: (sent: number) => void,
  method: 'POST' | 'PATCH' = 'POST',
  retried = false,
): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open(method, `/api${path}`);
    xhr.withCredentials = true;
    for (const [k, v] of Object.entries(TUNNEL_HEADERS)) xhr.setRequestHeader(k, v);
    if (accessToken) xhr.setRequestHeader('Authorization', `Bearer ${accessToken}`);
    xhr.upload.onprogress = (e) => e.lengthComputable && onProgress(e.loaded / e.total);
    xhr.onerror = () => reject(ApiError.network());
    xhr.onload = () => {
      let body: unknown;
      try {
        body = xhr.responseText ? JSON.parse(xhr.responseText) : undefined;
      } catch {
        body = undefined;
      }
      if (xhr.status === 401 && !retried) {
        void refreshSession().then((token) => {
          if (token) uploadWithProgress<T>(path, form, onProgress, method, true).then(resolve, reject);
          else {
            expiredListeners.forEach((listener) => listener());
            reject(ApiError.fromBody(401, body));
          }
        });
        return;
      }
      if (xhr.status >= 200 && xhr.status < 300) resolve(body as T);
      else reject(ApiError.fromBody(xhr.status, body));
    };
    xhr.send(form);
  });
}

export const api = {
  get: <T>(path: string, query?: Query, signal?: AbortSignal) =>
    request<T>('GET', path, { query, signal }),
  post: <T>(path: string, body?: unknown) => request<T>('POST', path, { body }),
  patch: <T>(path: string, body?: unknown) => request<T>('PATCH', path, { body }),
  put: <T>(path: string, body?: unknown) => request<T>('PUT', path, { body }),
  delete: <T>(path: string, query?: Query) => request<T>('DELETE', path, { query }),
  upload: <T>(path: string, form: FormData, method: 'POST' | 'PATCH' = 'POST') => request<T>(method, path, { form }),
  download: (path: string) => request<Blob>('GET', path, { blob: true }),
};
