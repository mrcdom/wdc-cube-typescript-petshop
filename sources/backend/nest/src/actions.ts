/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The infrastructure for action-based controllers. One controller per subject; each method:
 *
 *   @Put(':id')
 *   @Action(UnitUpdate)                                   // public route or profiles: read from the action by the guard
 *   update(@CurrentSession() session: ServerSession,      // token, validated user, language, clock
 *          @Deps() deps: ResourceDeps,                    // the repo in the request context and the server
 *          @Input() input: NestInput): Promise<Response> {  // path, query and body as they came
 *     return execute(new UnitUpdateResource(deps), session, input);
 *   }
 *
 * `execute` fills the Resource's fields from the request (each field's codec, as in the worker), runs it and returns
 * the Outcome's `Response` (the action's `encode`: status, headers, JSON or file). The one that writes it to Express is the `WebResponseInterceptor`, the outermost, after the transaction
 * commits; that is why `@Action` also tells Nest the response is not its own (the same effect as a `@Res()`).
 */
import { createParamDecorator, Res, SetMetadata, type ExecutionContext } from '@nestjs/common';
import type { Request } from 'express';
import { fieldsOf, type RestActionClass } from 'petshop-shared-api';
import { fillFromRequest, readsTextBody, responseOf, ServerSession, type ActionInput, type Resource, type ResourceDeps } from 'petshop-backend-resources';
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

/** Parameter: the request's `ServerSession` (headers, user validated by the guard, server clock). */
export const CurrentSession = createParamDecorator((_: unknown, context: ExecutionContext): ServerSession => {
  const req = context.switchToHttp().getRequest<Request>();
  const state = RequestContext.current();
  return new ServerSession({ authorization: req.headers.authorization, acceptLanguage: req.headers['accept-language'] }, state.user, state.server);
});

/** Parameter: the Resources' dependencies (the repo in the request context and the server). */
export const Deps = createParamDecorator((): ResourceDeps => {
  const state = RequestContext.current();
  return { repo: state.repo, server: state.server };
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

/** Fills the Resource's fields from the request (if given), runs it and returns the response of its Outcome. */
export async function execute<R extends Resource>(resource: R, session: ServerSession, input?: NestInput): Promise<Response> {
  if (input && fieldsOf(resource.definition).length) {
    // the spreadsheet without a form: the body as it came (a JSON text, parsed; anything else, its bytes)
    const { body } = input;
    const text = readsTextBody(resource.definition) && !(body instanceof FormData) && typeof body !== 'string';
    fillFromRequest(resource, text ? { ...input, path: input.path, query: input.query, body: input.text } : input);
  }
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
