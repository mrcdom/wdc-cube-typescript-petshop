/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Guarda de sessão e perfil, a mesma regra do roteador neutro: token `Bearer demo.<id>.<x>` de um usuário que
 * existe (senão 401 `sessao`); perfil fora dos perfis da rota, 403 `acesso`. Rotas públicas: `@Public()` nos
 * controladores, `auth: false` na tabela do núcleo. No adaptador genérico, rota inexistente passa (o controlador
 * responde 404/405, como o roteador neutro, que procura a rota antes de autenticar).
 */
import { Inject, Injectable, type CanActivate, type ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { Request } from 'express';
import type { Profile } from 'petshop-contract';
import { HttpError, msg, sessionService } from 'petshop-core';
import { CORE_ADAPTER, coreMatchOf } from './core-routes/core-routes';
import { RequestContext } from './request-context';
import { PROFILES, PUBLIC } from './tokens';

@Injectable()
export class SessionGuard implements CanActivate {
  constructor(@Inject(Reflector) private readonly reflector: Reflector) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const targets = [context.getHandler(), context.getClass()];
    let open: boolean;
    let profiles: readonly Profile[] | undefined;
    if (this.reflector.getAllAndOverride<boolean>(CORE_ADAPTER, targets)) {
      const match = coreMatchOf(context.switchToHttp().getRequest<Request>());
      if (match === undefined || match === 'method') return true;
      open = match.route.auth === false;
      profiles = match.route.profiles;
    } else {
      open = this.reflector.getAllAndOverride<boolean>(PUBLIC, targets) ?? false;
      profiles = this.reflector.getAllAndOverride<readonly Profile[]>(PROFILES, targets);
    }
    if (open) return true;
    const state = RequestContext.current();
    const id = sessionService.userIdOfToken(context.switchToHttp().getRequest<Request>().headers.authorization);
    const user = id === null ? null : await state.data.users.fetchById(id);
    if (!user) throw new HttpError(401, 'sessao', msg('server.session'));
    if (profiles && !profiles.includes(user.profile)) throw new HttpError(403, 'acesso', msg('server.forbidden'));
    state.authenticate(user);
    return true;
  }
}
