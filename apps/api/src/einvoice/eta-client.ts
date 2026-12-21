import { Injectable, ServiceUnavailableException } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { etaCanonical, type EtaDocument } from './eta-document';

/** What the portal said of a sent document. */
export interface EtaAccepted {
  uuid: string;
  longId: string;
  internalId: string;
}
export interface EtaRejected {
  internalId: string;
  error: string;
}

/** A sent document's state, as the portal checked it. */
export interface EtaDetails {
  status: 'Submitted' | 'Valid' | 'Invalid' | 'Rejected' | 'Cancelled';
  longId?: string;
  errors: string[];
}

type Fetcher = (url: string, init: RequestInit) => Promise<Response>;

/** One sending to the portal as it went: the request's body and the portal's answer (no keys, no token). */
export interface EtaExchange {
  id: string;
  sentAt: string;
  taxNumber: string;
  env: 'preprod' | 'prod';
  request: unknown;
  response: { status: number; body: unknown };
}

/** The sendings kept to download from the page: the latest only, while the server runs. */
const KEPT_EXCHANGES = 20;

const PORTAL = {
  preprod: {
    id: 'https://id.preprod.eta.gov.eg',
    api: 'https://api.preprod.invoicing.eta.gov.eg',
  },
  prod: {
    id: 'https://id.eta.gov.eg',
    api: 'https://api.invoicing.eta.gov.eg',
  },
} as const;

/** The details of an error the portal returned, in one line. */
function errorText(error: unknown): string {
  if (typeof error === 'string') return error;
  if (!error || typeof error !== 'object') return '';
  const e = error as { message?: string; details?: unknown[] };
  const details = (e.details ?? []).map((d) => errorText(d)).filter(Boolean);
  return [e.message, ...details].filter(Boolean).join(' · ');
}

/**
 * The tax portal's API (e-invoice): a token per company (its ERP keys, from the
 * environment, by its tax number), sending documents and reading their state. The
 * signature (version 1.0) comes from the signing service on the computer the USB
 * tokens are in; without it only the test portal takes the documents, unsigned (0.9).
 */
@Injectable()
export class EtaClient {
  /** Replaced in the tests: nothing reaches the portal from them. */
  fetcher: Fetcher = (url, init) => fetch(url, init);

  private exchanges: EtaExchange[] = [];

  /** A sending kept, by its id (the page downloads it as JSON). */
  exchange(id: string): EtaExchange | null {
    return this.exchanges.find((x) => x.id === id) ?? null;
  }

  /**
   * Keeps a sending: in memory for the page, and in two files (…_request.json,
   * …_response.json) when ETA_SAVE_JSON=1, in ETA_JSON_DIR (eta-json by default).
   */
  private keep(x: Omit<EtaExchange, 'id' | 'sentAt'>): string {
    const sent = new Date();
    const id = randomUUID();
    this.exchanges.unshift({ id, sentAt: sent.toISOString(), ...x });
    this.exchanges.length = Math.min(this.exchanges.length, KEPT_EXCHANGES);
    if (process.env.ETA_SAVE_JSON === '1') {
      try {
        const dir = resolve(process.env.ETA_JSON_DIR || 'eta-json');
        mkdirSync(dir, { recursive: true });
        // the time in Cairo, as a file name: 2026-12-12_19-05-33
        const at = new Intl.DateTimeFormat('sv-SE', {
          timeZone: 'Africa/Cairo',
          dateStyle: 'short',
          timeStyle: 'medium',
        })
          .format(sent)
          .replace(' ', '_')
          .replace(/:/g, '-');
        const base = join(dir, `${at}_${x.taxNumber}`);
        writeFileSync(
          `${base}_request.json`,
          JSON.stringify(x.request, null, 2),
        );
        writeFileSync(
          `${base}_response.json`,
          JSON.stringify(x.response, null, 2),
        );
      } catch {
        // a file not written does not stop the sending
      }
    }
    return id;
  }

  private tokens = new Map<
    string,
    { token: string; until: number; who: string }
  >();

  get env(): 'preprod' | 'prod' {
    return process.env.ETA_ENV === 'prod' ? 'prod' : 'preprod';
  }

  /** The document version it sends: 1.0 (signed), or 0.9 on the test portal without a signer. */
  get version(): '1.0' | '0.9' {
    return process.env.ETA_SIGNER_URL ? '1.0' : '0.9';
  }

  /**
   * A signing service by the server signs (ETA_SIGNER_URL, the tokens on its computer);
   * else the signing program on each user's computer signs, through the browser.
   */
  get serverSigns(): boolean {
    return !!process.env.ETA_SIGNER_URL;
  }

  /** Why this company's invoices cannot be sent now, or null. */
  unavailable(taxNumber: string): string | null {
    if (!this.keys(taxNumber))
      return `مفاتيح منظومة الضرائب غير موجودة في ملف .env: مفاتيح الحساب المفوَّض (ETA_CLIENT_ID وETA_CLIENT_SECRET)، أو مفاتيح هذه الشركة (ETA_CLIENT_ID_${taxNumber} وETA_CLIENT_SECRET_${taxNumber})`;
    return null;
  }

  /**
   * The keys a company's invoices are sent with: its own ERP keys, or else the keys of
   * the account the companies delegated (an intermediary), which signs in on behalf of
   * the company (onbehalfof: its tax number).
   */
  private keys(
    taxNumber: string,
  ): { id: string; secret: string; onBehalfOf: string | null } | null {
    const own = {
      id: process.env[`ETA_CLIENT_ID_${taxNumber}`],
      secret: process.env[`ETA_CLIENT_SECRET_${taxNumber}`],
    };
    if (own.id && own.secret)
      return { id: own.id, secret: own.secret, onBehalfOf: null };
    const id = process.env.ETA_CLIENT_ID;
    const secret = process.env.ETA_CLIENT_SECRET;
    return id && secret ? { id, secret, onBehalfOf: taxNumber } : null;
  }

  private async token(taxNumber: string): Promise<string> {
    const cached = this.tokens.get(taxNumber);
    if (cached && cached.until > Date.now()) return cached.token;
    const keys = this.keys(taxNumber);
    if (!keys)
      throw new ServiceUnavailableException(this.unavailable(taxNumber));
    const res = await this.fetcher(`${PORTAL[this.env].id}/connect/token`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
        // the delegated account signs in for the company
        ...(keys.onBehalfOf ? { onbehalfof: keys.onBehalfOf } : {}),
      },
      body: new URLSearchParams({
        grant_type: 'client_credentials',
        client_id: keys.id,
        client_secret: keys.secret,
        scope: 'InvoicingAPI',
      }).toString(),
    });
    if (!res.ok)
      throw new ServiceUnavailableException(
        await this.loginRefused(res, keys.onBehalfOf),
      );
    const body = (await res.json()) as {
      access_token: string;
      expires_in?: number;
    };
    this.tokens.set(taxNumber, {
      token: body.access_token,
      who: tokenWho(body.access_token),
      // a minute early, so a token never runs out in the middle of a request
      until: Date.now() + ((body.expires_in ?? 3600) - 60) * 1000,
    });
    return body.access_token;
  }

  /** Why the portal refused the sign-in, from its error code (never the keys). */
  private async loginRefused(res: Response, onBehalfOf: string | null) {
    let code = '';
    try {
      const body = (await res.json()) as { error?: unknown };
      if (typeof body.error === 'string') code = body.error;
    } catch {
      // no JSON body
    }
    const portal =
      this.env === 'prod' ? 'المنظومة الحقيقية' : 'المنظومة التجريبية';
    const reason =
      code === 'invalid_client'
        ? `المفاتيح غير صحيحة أو ليست من ${portal} (ETA_ENV=${this.env}): راجع ETA_CLIENT_ID وETA_CLIENT_SECRET في ملف .env`
        : code === 'unauthorized_client' || code === 'invalid_grant'
          ? onBehalfOf
            ? `الحساب غير مفوَّض من الشركة ${onBehalfOf} على ${portal}، أو التفويض لا يشمل إرسال المستندات`
            : 'هذا النظام غير مسموح له بالدخول: راجع تسجيل نظام الـ ERP'
          : `راجع المفاتيح في ملف .env${onBehalfOf ? '، وتفويض الشركة للحساب' : ''}`;
    return `رفضت منظومة الضرائب الدخول (${res.status}${code ? ` ${code}` : ''}): ${reason}`;
  }

  /** The document with its signature from the signing service (1.0), or as it is (0.9). */
  private async signed(doc: EtaDocument, taxNumber: string) {
    const url = process.env.ETA_SIGNER_URL;
    if (!url) return doc;
    let res: Response;
    try {
      res = await this.fetcher(`${url.replace(/\/$/, '')}/sign`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        // the text the portal checks the signature against, built from the same document
        body: JSON.stringify({ taxNumber, data: etaCanonical(doc) }),
      });
    } catch {
      throw new ServiceUnavailableException(
        'خدمة التوقيع الإلكتروني لا تستجيب: تأكد من تشغيلها وتركيب التوكن',
      );
    }
    if (!res.ok)
      throw new ServiceUnavailableException(
        signerRefusal(await res.text(), taxNumber),
      );
    const { signature } = (await res.json()) as { signature: string };
    return { ...doc, signatures: [{ signatureType: 'I', value: signature }] };
  }

  /**
   * The signing service's state: off (no ETA_SIGNER_URL), not answering, or the
   * companies it signs for and whether each one's token is plugged in.
   */
  async signerStatus(): Promise<{
    configured: boolean;
    ok: boolean;
    companies: {
      taxNumber: string;
      found: boolean;
      subject: string | null;
      notAfter: string | null;
      /** its PIN: saved, asked by Windows, refused by the token, or unreadable here */
      pin?: 'saved' | 'ask' | 'refused' | 'unreadable';
    }[];
  }> {
    const url = process.env.ETA_SIGNER_URL;
    if (!url) return { configured: false, ok: false, companies: [] };
    try {
      const res = await this.fetcher(`${url.replace(/\/$/, '')}/health`, {
        method: 'GET',
        signal: AbortSignal.timeout(3000),
      });
      if (!res.ok) return { configured: true, ok: false, companies: [] };
      const body = (await res.json()) as {
        companies?: {
          taxNumber: string;
          found: boolean;
          subject: string | null;
          notAfter: string | null;
          pin?: 'saved' | 'ask' | 'refused' | 'unreadable';
        }[];
      };
      return { configured: true, ok: true, companies: body.companies ?? [] };
    } catch {
      return { configured: true, ok: false, companies: [] };
    }
  }

  /** Sends one company's documents together. */
  async submit(
    taxNumber: string,
    docs: EtaDocument[],
    signedAlready = false,
  ): Promise<{
    submissionId: string;
    accepted: EtaAccepted[];
    rejected: EtaRejected[];
    /** the sending kept, to download as JSON */
    exchangeId: string;
  }> {
    const token = await this.token(taxNumber);
    const documents = [];
    for (const d of docs)
      documents.push(signedAlready ? d : await this.signed(d, taxNumber));
    const res = await this.fetcher(
      `${PORTAL[this.env].api}/api/v1/documentsubmissions`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ documents }),
      },
    );
    const text = await res.text().catch(() => '');
    let body: {
      submissionId?: string;
      acceptedDocuments?: EtaAccepted[];
      rejectedDocuments?: { internalId: string; error: unknown }[];
      error?: unknown;
    } = {};
    try {
      body = JSON.parse(text) as typeof body;
    } catch {
      body = {};
    }
    const exchangeId = this.keep({
      taxNumber,
      env: this.env,
      request: { documents },
      response: {
        status: res.status,
        body: text ? (safeJson(text) ?? text) : null,
      },
    });
    if (!res.ok && !body.rejectedDocuments)
      throw Object.assign(
        new ServiceUnavailableException(
          `رفضت منظومة الضرائب الإرسال (${res.status}): ${errorText(body.error ?? body) || 'بدون تفاصيل'}`,
        ),
        { exchangeId },
      );
    return {
      exchangeId,
      submissionId: body.submissionId ?? '',
      accepted: body.acceptedDocuments ?? [],
      rejected: (body.rejectedDocuments ?? []).map((r) => {
        const error = errorText(r.error);
        // whom the portal took the sender for: the issuer, or an intermediary for it
        const who = this.tokens.get(taxNumber)?.who;
        return {
          internalId: r.internalId,
          error:
            /submitter/i.test(error) && who
              ? `${error} — دخلت المنظومة باسم: ${who}`
              : error,
        };
      }),
    };
  }

  /** A sent document's state, with the errors of the steps that failed. */
  async details(taxNumber: string, uuid: string): Promise<EtaDetails> {
    const token = await this.token(taxNumber);
    const res = await this.fetcher(
      `${PORTAL[this.env].api}/api/v1/documents/${uuid}/details`,
      {
        method: 'GET',
        headers: { Authorization: `Bearer ${token}` },
      },
    );
    if (!res.ok)
      throw new ServiceUnavailableException(
        `تعذّرت قراءة حالة الفاتورة من منظومة الضرائب (${res.status})`,
      );
    const body = (await res.json()) as {
      status: EtaDetails['status'];
      longId?: string;
      validationResults?: {
        validationSteps?: { status: string; error?: unknown }[];
      };
    };
    return {
      status: body.status,
      longId: body.longId,
      errors: (body.validationResults?.validationSteps ?? [])
        .filter((s) => s.status === 'Invalid' && s.error)
        .map((s) => errorText(s.error)),
    };
  }

  /** A valid document's PDF as the portal prints it. */
  async pdf(taxNumber: string, uuid: string): Promise<Buffer> {
    const token = await this.token(taxNumber);
    const res = await this.fetcher(
      `${PORTAL[this.env].api}/api/v1/documents/${uuid}/pdf`,
      {
        method: 'GET',
        headers: { Authorization: `Bearer ${token}` },
      },
    );
    if (!res.ok)
      throw new ServiceUnavailableException(
        `تعذّر تنزيل نسخة الفاتورة من منظومة الضرائب (${res.status})`,
      );
    return Buffer.from(await res.arrayBuffer());
  }

  /** Cancels a valid document on the portal, with the reason. */
  async cancel(taxNumber: string, uuid: string, reason: string) {
    const token = await this.token(taxNumber);
    const res = await this.fetcher(
      `${PORTAL[this.env].api}/api/v1.0/documents/state/${uuid}/state`,
      {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ status: 'cancelled', reason }),
      },
    );
    if (!res.ok) {
      const body = (await res.json().catch(() => ({}))) as { error?: unknown };
      throw new ServiceUnavailableException(
        `رفضت منظومة الضرائب الإلغاء (${res.status}): ${errorText(body.error ?? body) || 'ربما انتهت المدة المسموح فيها بالإلغاء'}`,
      );
    }
  }

  /** The portal's page of a valid document (its QR code points there). */
  publicUrl(uuid: string, longId: string) {
    return etaPublicUrl(uuid, longId);
  }
}

/** The portal's page of a valid document: what its QR code on the invoice opens. */
export function etaPublicUrl(uuid: string, longId: string) {
  const host =
    process.env.ETA_ENV === 'prod'
      ? 'invoicing.eta.gov.eg'
      : 'preprod.invoicing.eta.gov.eg';
  return `https://${host}/documents/${uuid}/share/${longId}`;
}

/** The signing service's refusal, in words: its code when it gives one, else its message. */
export function signerRefusal(text: string, taxNumber: string): string {
  let body: { error?: string; code?: string } = {};
  try {
    body = JSON.parse(text) as { error?: string; code?: string };
  } catch {
    body = { error: text };
  }
  if (body.code === 'PIN_REFUSED')
    return `رفض توكن الشركة ${taxNumber} الرقم السري المحفوظ، ولن يُجرَّب مرة أخرى حتى لا يُقفَل التوكن: شغّل tools\\eta-signer\\setup.bat واكتب الرقم الصحيح، ثم stop.bat وstart.bat`;
  if (body.code === 'TOKEN_MISSING')
    return `توكن الشركة ${taxNumber} غير مركَّب: ركّبه ثم أعد الإرسال`;
  return `تعذّر توقيع الفاتورة: ${(body.error ?? text).slice(0, 300)}`;
}

/**
 * Whom the portal's sign-in is for, read from its token (a JWT): the claims naming a
 * taxpayer or an intermediary (registration numbers, names), never the token itself.
 */
export function tokenWho(token: string): string {
  try {
    const payload = JSON.parse(
      Buffer.from(token.split('.')[1] ?? '', 'base64url').toString('utf8'),
    ) as Record<string, unknown>;
    const said = Object.entries(payload)
      .filter(
        ([k, v]) =>
          /rin|tax|intermed|behalf|taxpayer|name|profile/i.test(k) &&
          (typeof v === 'string' || typeof v === 'number'),
      )
      .map(([k, v]) => `${k}=${String(v).slice(0, 80)}`);
    return said.length ? said.join('، ') : 'غير مذكور في تذكرة الدخول';
  } catch {
    return 'غير مذكور في تذكرة الدخول';
  }
}

function safeJson(text: string): unknown {
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return null;
  }
}
