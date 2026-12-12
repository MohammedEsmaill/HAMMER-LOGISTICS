import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { Request } from 'express';
import { AuthUser, can } from '../auth-user';
import {
  PERMISSIONS_KEY,
  PermissionRequirement,
} from '../decorators/permissions.decorator';
import { PORTAL_KEY } from '../decorators/portal.decorator';

/** Global guard, runs after JwtAuthGuard: checks @RequirePermissions / @RequireAnyPermission. */
@Injectable()
export class PermissionsGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const targets = [context.getHandler(), context.getClass()];
    const user = context
      .switchToHttp()
      .getRequest<Request & { user?: AuthUser }>().user;
    // the client portal and the system keep apart: a client's account reaches the
    // portal's routes only, and the staff never the portal's own
    const portal = this.reflector.getAllAndOverride<
      'only' | 'also' | undefined
    >(PORTAL_KEY, targets);
    if (user?.accountType === 'CLIENT' && !portal)
      throw new ForbiddenException('ليس لديك صلاحية لهذا الإجراء');
    if (user && user.accountType !== 'CLIENT' && portal === 'only')
      throw new ForbiddenException('هذه الصفحة لعملاء بوابة العملاء');

    const requirement = this.reflector.getAllAndOverride<
      PermissionRequirement | undefined
    >(PERMISSIONS_KEY, targets);
    if (!requirement) return true;
    if (!user) return false;

    const check = (p: (typeof requirement.permissions)[number]) => can(user, p);
    const allowed =
      requirement.mode === 'all'
        ? requirement.permissions.every(check)
        : requirement.permissions.some(check);
    if (!allowed) throw new ForbiddenException('ليس لديك صلاحية لهذا الإجراء');
    return true;
  }
}
