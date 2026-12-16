-- A money document may be cancelled: its own status (added apart, before it is used)
ALTER TYPE "ApprovalStatus" ADD VALUE 'CANCELLED';
-- a cancellation's alert in the bell
ALTER TYPE "InboxKind" ADD VALUE 'CANCELLATION';
