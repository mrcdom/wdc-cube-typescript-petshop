/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The infrastructure for action-based controllers. One controller per subject; each method:
 *
 *   @Put(':id')
 *   @Action(UnitUpdate)                                   // public route or profiles: read from the action by the guard
 *   update(@CurrentSession() session: ServerSession,      // token, validated user, language, clock
 *          @Deps() deps: ResourceDeps,                    // the data in the request context and the server
 *          @Param('id', IdPipe) id: number,
 *          @Body() body: unknown): Promise<Response> {
 *     return execute(new UnitUpdateResource(deps).id(id).changes(body as UnitChanges), session);
 *   }
 *
 * `execute` runs the Resource and returns the Outcome's `Response` (the action's `encode`: status, headers, JSON or
 * file). The one that writes it to Express is the `WebResponseInterceptor`, the outermost, after the transaction
 * commits; that is why `@Action` also tells Nest the response is not its own (the same effect as a `@Res()`).
 */
import { createParamDecorator, Res, SetMetadata, type ExecutionContext } from '@nestjs/common';
import type { Request } from 'express';
import type { RestActionClass } from 'petshop-shared-api';
import { responseOf, ServerSession, type Resource, type ResourceDeps } from 'petshop-backend-resources';
import { RequestContext } from './request-context';

/** Metadata: the action the method serves (the guard reads `profiles`; the simulation, `simulated`). */
export const ACTION = 'petshop:action';

/** The method serves the given action: profiles come from the action; the response is written by the interceptor, after the commit. */
export function Action(action: Pick<RestActionClass, 'name' | 'route' | 'profiles' | 'simulated'>): MethodDecorator {
  return (target, key, descriptor) => {
    SetMetadata(ACTION, action)(target, key, descriptor);
    // a `@Res()` after the last declared parameter: Nest passes the response as an extra (ignored) argument
    // and stops responding on its own
    const handler = descriptor.value as unknown as (...args: unknown[]) => unknown;
    Res()(target, key, handler.length);
  };
}

/** Parameter: the request's `ServerSession` (headers, user validated by the guard, server clock). */
export const CurrentSession = createParamDecorator((_: unknown, context: ExecutionContext): ServerSession => {
  const req = context.switchToHttp().getRequest<Request>();
  const state = RequestContext.current();
  return new ServerSession({ authorization: req.headers.authorization, acceptLanguage: req.headers['accept-language'] }, state.user, state.server);
});

/** Parameter: the Resources' dependencies (the data in the request context and the server). */
export const Deps = createParamDecorator((): ResourceDeps => {
  const state = RequestContext.current();
  return { data: state.data, server: state.server };
});

/** Runs the Resource and returns the response of its Outcome. */
export async function execute<R extends Resource>(resource: R, session: ServerSession): Promise<Response> {
  return responseOf(resource.encode(await resource.run(session)));
}

/**
 * The request query into the action's parameters, as it came (text; repeated name = list): the same the worker does.
 * The Resource reads and validates (400 with the parameter name); that is why lists with many filters do not go one
 * by one through the fluent methods, which are typed for the client. Missing ones (`undefined`) are left out.
 */
export function withQuery<R extends Resource>(resource: R, query: Record<string, unknown>): R {
  for (const [name, value] of Object.entries(query)) {
    if (typeof value === 'string') resource.queryParams[name] = value;
    else if (Array.isArray(value)) resource.queryParams[name] = value.map(String);
  }
  return resource;
}
