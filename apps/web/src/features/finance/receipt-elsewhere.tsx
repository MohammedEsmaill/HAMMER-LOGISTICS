import { useCallback, useRef, useState } from 'react';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { ApiError } from '@/lib/api-error';

/** The API's question before saving (409 with a code): answered by sending again, confirmed. */
export function isQuestion(e: unknown, code: string): e is ApiError {
  return (
    e instanceof ApiError &&
    e.status === 409 &&
    !!e.body &&
    typeof e.body === 'object' &&
    (e.body as { code?: unknown }).code === code
  );
}

/** A receipt number already on another shipment. */
export const isReceiptElsewhere = (e: unknown): e is ApiError => isQuestion(e, 'RECEIPT_ELSEWHERE');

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
  return useConfirmQuestion('RECEIPT_ELSEWHERE', {
    title: 'رقم إيصال مسجّل على شحنة أخرى',
    question: 'هل هو إيصال مختلف يحمل الرقم نفسه؟',
    confirmLabel: 'نعم، إيصال مختلف',
  });
}

/**
 * Any of the API's questions before saving: an entry like one recorded the same day
 * (POSSIBLE_DUPLICATE), a container on another recent shipment (CONTAINER_ELSEWHERE)…
 * The save is sent again with `confirmed` on «نعم»; cancelling leaves nothing saved.
 */
export function useConfirmQuestion(code: string, text: { title: string; question: string; confirmLabel: string }) {
  const [ask, setAsk] = useState<Ask | null>(null);
  const settled = useRef(false);
  const lastError = useRef<unknown>(null);

  const guard = useCallback(
    <T,>(send: (confirmed?: boolean) => Promise<T>): Promise<T> =>
      send().catch((e: unknown) => {
        if (!isQuestion(e, code)) throw e;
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
    [code],
  );

  const dialog = (
    <ConfirmDialog
      open={!!ask}
      title={text.title}
      message={
        <>
          <span className="block">{ask?.message}</span>
          <span className="mt-2 block">{text.question}</span>
        </>
      }
      confirmLabel={text.confirmLabel}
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
          ask.fail(lastError.current ?? new ApiError(400, ['لم يُحفظ شيء']));
        setAsk(null);
      }}
    />
  );

  return { guard, dialog };
}
