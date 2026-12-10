import {
  CallHandler,
  ExecutionContext,
  Injectable,
  NestInterceptor,
} from '@nestjs/common';
import type { Request } from 'express';
import { Observable, tap } from 'rxjs';

/**
 * The version of the fixed lists. Every browser keeps the lists for an hour (and across
 * reloads), and asks for this every minute: when it changed, it fetches the lists again,
 * so what one user adds shows on the other devices within a minute. It starts from the
 * boot time, so a restart (an update adds lists by the seed) changes it too.
 */
const boot = Date.now().toString(36);
let changes = 0;

export const lookupsVersion = {
  get: () => `${boot}.${changes}`,
  bump: () => {
    changes += 1;
  },
};

/** Bumps the version after each write (POST, PATCH, PUT, DELETE) that succeeded. */
@Injectable()
export class BumpLookupsVersion implements NestInterceptor {
  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    const { method } = context.switchToHttp().getRequest<Request>();
    return method === 'GET'
      ? next.handle()
      : next.handle().pipe(tap(() => lookupsVersion.bump()));
  }
}
