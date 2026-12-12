import { SetMetadata } from '@nestjs/common';

export const PORTAL_KEY = 'portal';

/**
 * The client portal. A client's account may call only the routes marked here; a route
 * marked 'only' is for clients' accounts alone, 'also' for the staff as well (signing
 * out, its profile, its password).
 */
export const Portal = (mode: 'only' | 'also' = 'only') =>
  SetMetadata(PORTAL_KEY, mode);
