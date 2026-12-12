/**
 * The signing program on the user's own computer (tools/eta-signer): it signs the
 * e-invoices with the USB token plugged into this computer. The page asks the server for
 * the documents' text, has this program sign it, and sends the signatures back: the
 * token never leaves the user's computer, and the server never reaches it.
 */
import script from '../../../../../tools/eta-signer/eta-signer.ps1?raw';

const SIGNER = 'http://localhost:4590';

/** the token's PIN, as the signing program keeps it */
export type PinState = 'saved' | 'ask' | 'refused' | 'unreadable';

export interface LocalToken {
  taxNumber: string;
  found: boolean;
  subject: string | null;
  notAfter: string | null;
  pin?: PinState;
}

export interface LocalSigner {
  ok: boolean;
  version?: string;
  computer?: string | null;
  companies: LocalToken[];
}

/** A document to sign, as the server prepared it. */
export interface ToSign {
  kind: 'INVOICE' | 'NOTE';
  id: number;
  invoiceNo: string;
  taxNumber: string;
  data: string;
  hash: string;
}

export interface Signed {
  kind: 'INVOICE' | 'NOTE';
  id: number;
  hash: string;
  signature: string;
}

/** The signing program on this computer, or null when it does not answer (or refuses this address). */
export async function localSigner(): Promise<LocalSigner | null> {
  try {
    const res = await fetch(`${SIGNER}/health`, { signal: AbortSignal.timeout(2500) });
    if (!res.ok) return null;
    return (await res.json()) as LocalSigner;
  } catch {
    return null;
  }
}

/** The signing program did not sign: why in words, and its code (PIN_REFUSED, TOKEN_MISSING ...). */
export class SignError extends Error {
  readonly code?: string;
  constructor(message: string, code?: string) {
    super(message);
    this.code = code;
  }
}

/** Why the signing program did not sign, in words. */
function refusal(code: string | undefined, error: string | undefined, taxNumber: string): string {
  if (code === 'TOKEN_MISSING') return `توكن الشركة ${taxNumber} غير مركَّب في هذا الجهاز`;
  if (code === 'PIN_REFUSED')
    return `رفض توكن الشركة ${taxNumber} الرقم السري: لم يُحفظ، ويُطلب في الإرسال التالي. تأكد منه، فالتوكن يُقفَل بعد عدة محاولات خاطئة`;
  if (code === 'SWITCHING')
    return 'تعريف التوكن على هذا الجهاز يعمل بنسخة 32-bit فقط، فأعاد برنامج التوقيع تشغيل نفسه بها: أعد الإرسال بعد 10 ثوانٍ';
  if (code === 'PROVIDER') return 'تعريف التوكن على هذا الجهاز لا يعمل: أعد تثبيت تعريف ePass2003 من Egypt Trust، ثم أعد تشغيل الجهاز';
  if (code === 'ORIGIN') return 'برنامج التوقيع على هذا الجهاز مُعَدّ لعنوان آخر للنظام: نزّله من هذه الصفحة وثبّته مرة أخرى';
  return `تعذّر التوقيع: ${error ?? 'بدون تفاصيل'}`;
}

/** Signs one document's text with the token of its company (the PIN window may show the first time). */
export async function signLocally(taxNumber: string, data: string): Promise<string> {
  let res: Response;
  try {
    res = await fetch(`${SIGNER}/sign`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ taxNumber, data }),
      // the PIN window waits for the user
      signal: AbortSignal.timeout(180_000),
    });
  } catch {
    throw new SignError('برنامج التوقيع على جهازك لا يستجيب: نزّله وثبّته من هذه الصفحة، أو أعد تشغيل الجهاز', 'NO_ANSWER');
  }
  const body = (await res.json().catch(() => ({}))) as { signature?: string; code?: string; error?: string };
  if (!res.ok || !body.signature) throw new SignError(refusal(body.code, body.error, taxNumber), body.code);
  return body.signature;
}

/**
 * The installer: one .bat file carrying the signing program and this system's address.
 * Run once on each computer that signs: it puts the program in the user's folder, has it
 * start by itself at sign-in, and allows this address only.
 */
export function downloadSigner() {
  const origin = window.location.origin;
  const head = [
    '@echo off',
    'rem HAMMER LINE: installs the e-invoice signing program for this Windows user.',
    'rem Plug the token in first. Run it again to update the program.',
    'setlocal',
    'set "SIGNER_BAT=%~f0"',
    'set "DEST=%LOCALAPPDATA%\\HAMMER LINE Signer"',
    'if not exist "%DEST%" mkdir "%DEST%"',
    // the program is written out of this file (after the marker below)
    `powershell -NoProfile -ExecutionPolicy Bypass -Command "$t=[IO.File]::ReadAllText($env:SIGNER_BAT); $i=$t.IndexOf('::'+'SIGNER-SCRIPT'); $j=$t.IndexOf([char]10,$i); [IO.File]::WriteAllText((Join-Path $env:DEST 'eta-signer.ps1'), $t.Substring($j+1))"`,
    `powershell -NoProfile -ExecutionPolicy Bypass -File "%DEST%\\eta-signer.ps1" -Install -Origin "${origin}"`,
    'pause',
    'goto :eof',
    '::SIGNER-SCRIPT',
  ];
  const text = `${head.join('\r\n')}\r\n${script.replace(/\r?\n/g, '\r\n')}`;
  const url = URL.createObjectURL(new Blob([text], { type: 'application/octet-stream' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = 'HAMMER-LINE-Signer-Setup.bat';
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}
