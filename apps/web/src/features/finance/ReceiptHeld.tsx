/**
 * «الإيصال الأصلي معي»: ticked by default. Off when the operation is paid before its
 * original receipt came; it then waits in «بانتظار الإيصال» until it is received.
 */
export function ReceiptHeldCheck({ held, onChange, compact = false }: { held: boolean; onChange: (held: boolean) => void; compact?: boolean }) {
  return (
    <div className={compact ? '' : 'mt-1.5'}>
      <label className="inline-flex cursor-pointer items-center gap-2 text-sm">
        <input type="checkbox" className="size-4 accent-[var(--gold)]" checked={held} onChange={(e) => onChange(e.target.checked)} />
        الإيصال الأصلي معي
      </label>
      {!held && !compact && <p className="mt-1 text-xs text-warning">ستُسجَّل «بانتظار الإيصال» حتى تستلمه</p>}
    </div>
  );
}
