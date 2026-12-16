-- each morning, the rejected operations waiting for a correction, to who recorded them
ALTER TYPE "InboxKind" ADD VALUE 'REJECTED_OPEN';
