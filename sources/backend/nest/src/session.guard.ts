/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Guarda de sessão e perfil, a mesma regra do roteador neutro: token `Bearer demo.<id>.<x>` de um usuário que
 * existe (senão 401 `session`); perfil fora dos perfis da rota, 403 `forbidden`. De onde vêm os perfis: da ação
 * (`@Action(UnitUpdate)` → `UnitUpdate.profiles`, `'public'` = sem sessão); nos controladores sem ação,
 * `@Public()`/`@Profiles()` (o 404/405 do `FallbackController` é público, como no roteador neutro, que procura a
 * rota antes de autenticar).
 */
import { Inject, Injectable, type CanActivate, type ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { Request } from 'express';
import type { RestActionClass } from 'petshop-shared-api';
import type { Profile } from 'petshop-shared-api';
import { HttpError, msg, userIdOfToken } from 'petshop-backend-resources';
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
    const user = id === null ? null : await state.data.users.fetchById(id);
    if (!user) throw new HttpError(401, 'session', msg('server.session'));
    if (profiles && !profiles.includes(user.profile)) throw new HttpError(403, 'forbidden', msg('server.forbidden'));
    state.authenticate(user);
    return true;
  }
}
