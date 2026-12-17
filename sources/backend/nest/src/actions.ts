/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The infrastructure for action-based controllers. One controller per subject; each method:
 *
 *   @Put(':id')
 *   @Action(UnitUpdate)                                         // public route or profiles: read from the action by the guard
 *   async update(@CurrentSession() session: ServerSession,      // token, validated user, language, clock, the request's repo
 *                @Input() input: NestInput): Promise<Response> {    // path, query and body as they came
 *     const action = filled(new UnitUpdate(), input);           // the fields from the request (each field's codec)
 *     return replyOf(action, await action.run(session));        // run by its listener, the implementation; encoded
 *   }
 *
 * The action runs as the client runs it: its listener, installed at the boot, is the implementation in the core. The
 * Outcome becomes the `Response` by the action's `encode` (status, headers, JSON or file). The one that writes it to
 * Express is
 * the `WebResponseInterceptor`, the outermost, after the transaction commits; that is why `@Action` also tells Nest the
 * response is not its own (the same effect as a `@Res()`).
 */
import { createParamDecorator, Res, SetMetadata, type ExecutionContext } from '@nestjs/common';
import type { Request } from 'express';
import type { RestAction, RestActionClass } from 'petshop-shared-api';
import { fillFromRequest, readsTextBody, ServerSession, type ActionInput } from 'petshop-backend-business';
import { RequestContext } from './request-context';
import type { PetshopRequest } from './request-context.middleware';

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

/** Parameter: the request's `ServerSession` (headers, user validated by the guard, the repo in the request context, server). */
export const CurrentSession = createParamDecorator((_: unknown, context: ExecutionContext): ServerSession => {
  const req = context.switchToHttp().getRequest<Request>();
  const state = RequestContext.current();
  return new ServerSession({ authorization: req.headers.authorization, acceptLanguage: req.headers['accept-language'] }, state.user, {
    repo: state.repo,
    server: state.server,
  });
});

/** What came in the request: the path, the query and the body (parsed by the middleware) and the body's text. */
export interface NestInput extends ActionInput {
  /** The body's bytes as text (the CSV spreadsheet that came without a form). */
  readonly text: string;
}

/** Parameter: the request's path, query and body, for the action's fields. */
export const Input = createParamDecorator((_: unknown, context: ExecutionContext): NestInput => {
  const req = context.switchToHttp().getRequest<PetshopRequest>();
  return {
    path: (name) => req.params[name] as string | undefined,
    query(name) {
      // the query as it came: text, or a list when the name repeats
      const value = (req.query as Record<string, unknown>)[name];
      return typeof value === 'string' ? [value] : Array.isArray(value) ? value.map(String) : [];
    },
    body: req.body as unknown,
    text: req.rawBody?.toString('utf8') ?? '',
  };
});

export { replyOf } from 'petshop-backend-business';

/** The action's fields from the request (each field's codec, as in the worker); the spreadsheet without a form is the
 * body as it came (its bytes as text). */
export function filled<A extends RestAction>(action: A, input: NestInput): A {
  const { body } = input;
  const text = readsTextBody(action.definition) && !(body instanceof FormData) && typeof body !== 'string';
  return fillFromRequest(action, text ? { path: input.path, query: input.query, body: input.text } : input);
}
