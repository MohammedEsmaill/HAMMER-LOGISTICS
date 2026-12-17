import { useEffect, useRef, useState } from 'react';
import { setQuestionAsker } from '@/lib/api-client';
import { ConfirmDialog } from './ui/ConfirmDialog';

const TEXT: Record<string, { title: string; question: string; confirm: string }> = {
  POSSIBLE_DUPLICATE: { title: 'حركة مشابهة مسجّلة', question: 'هل هي حركة مختلفة تريد تسجيلها؟', confirm: 'نعم، سجّلها' },
  CONTAINER_ELSEWHERE: { title: 'حاوية مسجّلة على شحنة حديثة', question: 'هل هي شحنة أخرى فعلاً؟', confirm: 'نعم، سجّلها' },
};

/**
 * The API's questions before saving, for every form: the save waits for the answer and
 * is sent again, confirmed, on «نعم» (see setQuestionAsker in api-client).
 */
export function QuestionDialog() {
  const [ask, setAsk] = useState<{ code: string; message: string } | null>(null);
  const answer = useRef<((yes: boolean) => void) | null>(null);

  useEffect(() => {
    setQuestionAsker(
      (code, message) =>
        new Promise<boolean>((resolve) => {
          answer.current = resolve;
          setAsk({ code, message });
        }),
    );
    return () => setQuestionAsker(null);
  }, []);

  const text = ask ? (TEXT[ask.code] ?? TEXT.POSSIBLE_DUPLICATE) : TEXT.POSSIBLE_DUPLICATE;
  return (
    <ConfirmDialog
      open={!!ask}
      title={text.title}
      message={
        <>
          <span className="block">{ask?.message}</span>
          <span className="mt-2 block">{text.question}</span>
        </>
      }
      confirmLabel={text.confirm}
      danger={false}
      onConfirm={async () => {
        answer.current?.(true);
        answer.current = null;
      }}
      onClose={() => {
        answer.current?.(false);
        answer.current = null;
        setAsk(null);
      }}
    />
  );
}
