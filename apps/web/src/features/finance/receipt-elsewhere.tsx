import { useCallback, useRef, useState } from 'react';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { ApiError } from '@/lib/api-error';

/** The API's answer when a receipt number is already on another shipment: it asks before saving. */
export function isReceiptElsewhere(e: unknown): e is ApiError {
  return (
    e instanceof ApiError &&
    e.status === 409 &&
    !!e.body &&
    typeof e.body === 'object' &&
    (e.body as { code?: unknown }).code === 'RECEIPT_ELSEWHERE'
  );
}

interface Ask {
  message: string;
  retry: () => Promise<unknown>;
  done: (r: unknown) => void;
  fail: (e: unknown) => void;
}

/**
 * Wraps a save that carries a receipt number. A number used on the same shipment is refused
 * by the API; one used on another shipment asks the user if it is another receipt, and on
 * «نعم» the same save is sent again, confirmed. Cancelling leaves nothing saved.
 */
export function useReceiptElsewhere() {
  const [ask, setAsk] = useState<Ask | null>(null);
  const settled = useRef(false);
  const lastError = useRef<unknown>(null);

  const guard = useCallback(
    <T,>(send: (confirmed?: boolean) => Promise<T>): Promise<T> =>
      send().catch((e: unknown) => {
        if (!isReceiptElsewhere(e)) throw e;
        settled.current = false;
        lastError.current = null;
        return new Promise<T>((resolve, reject) =>
          setAsk({
            message: e.messages[0],
            retry: () => send(true),
            done: resolve as (r: unknown) => void,
            fail: reject,
          }),
        );
      }),
    [],
  );

  const dialog = (
    <ConfirmDialog
      open={!!ask}
      title="رقم إيصال مسجّل على شحنة أخرى"
      message={
        <>
          <span className="block">{ask?.message}</span>
          <span className="mt-2 block">هل هو إيصال مختلف يحمل الرقم نفسه؟</span>
        </>
      }
      confirmLabel="نعم، إيصال مختلف"
      danger={false}
      onConfirm={async () => {
        try {
          const r = await ask!.retry();
          settled.current = true;
          ask!.done(r);
        } catch (e) {
          lastError.current = e;
          throw e;
        }
      }}
      onClose={() => {
        if (ask && !settled.current)
          ask.fail(lastError.current ?? new ApiError(400, ['لم يُحفظ: رقم الإيصال مسجّل على شحنة أخرى']));
        setAsk(null);
      }}
    />
  );

  return { guard, dialog };
}
