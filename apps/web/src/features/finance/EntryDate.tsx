import { forwardRef } from 'react';
import { useIsTopManager } from '@/auth/auth-context';
import { TextField, type TextFieldProps } from '@/components/ui/TextField';

/**
 * A journal entry's date. A new entry goes on today's journal: only the CEO and the head
 * manager pick another day (an earlier one, a closed month). A recorded entry shows its date.
 */
export const EntryDate = forwardRef<HTMLInputElement, TextFieldProps & { editing?: boolean }>(function EntryDate({ editing = false, ...props }, ref) {
  const top = useIsTopManager();
  if (!top && !editing) return null;
  return <TextField ref={ref} {...props} />;
});
