/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Session and profile guard, the same rule as the neutral router: a `Bearer demo.<id>.<x>` token of a user that
 * exists (otherwise 401 `session`); a profile outside the route's profiles, 403 `forbidden`. Where the profiles
 * come from: the action (`@Action(UnitUpdate)` → `UnitUpdate.profiles`, `'public'` = no session); in controllers
 * without an action, `@Public()`/`@Profiles()` (the `FallbackController` 404/405 is public, as in the neutral
 * router, which looks up the route before authenticating).
 */
import { Inject, Injectable, type CanActivate, type ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { Request } from 'express';
import type { RestActionClass } from 'petshop-shared-api';
import type { Profile } from 'petshop-shared-api';
import { HttpError, msg, sharedData, userIdOfToken } from 'petshop-backend-resources';
import { ACTION } from './actions';
import { RequestContext } from './request-context';
import { PROFILES, PUBLIC } from './tokens';

@Injectable()
export class SessionGuard implements CanActivate {
  constructor(@Inject(Reflector) private readonly reflector: Reflector) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const targets = [context.getHandler(), context.getClass()];
    let open: boolean;
    let profiles: readonly Profile[] | undefined;
    const action = this.reflector.getAllAndOverride<Pick<RestActionClass, 'profiles'> | undefined>(ACTION, targets);
    if (action) {
      open = action.profiles === 'public';
      profiles = Array.isArray(action.profiles) ? (action.profiles as readonly Profile[]) : undefined;
    } else {
      open = this.reflector.getAllAndOverride<boolean>(PUBLIC, targets) ?? false;
      profiles = this.reflector.getAllAndOverride<readonly Profile[]>(PROFILES, targets);
    }
    if (open) return true;
    const state = RequestContext.current();
    const id = userIdOfToken(context.switchToHttp().getRequest<Request>().headers.authorization);
    const user = id === null ? null : await sharedData.userById(state.repo, id);
    if (!user) throw new HttpError(401, 'session', msg('server.session'));
    if (profiles && !profiles.includes(user.profile)) throw new HttpError(403, 'forbidden', msg('server.forbidden'));
    state.authenticate(user);
    return true;
  }
}
