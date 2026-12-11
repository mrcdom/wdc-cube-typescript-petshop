/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The common shapes of a success response, declared by the action (`static reply`): the base turns the response into the
 * Outcome on the client (`decode`) and the Outcome into the response on the server (`encode`). An action whose response
 * has another shape (a file with headers, a body that depends on the Outcome) overrides `decode`/`encode` instead.
 *
 *   static override readonly reply: Reply<ProductQuery.Outcome> = Reply.body('page');   // the body is `outcome.page`
 *   static override readonly reply: Reply<UserDelete.Outcome> = Reply.empty();           // no body
 *   static override readonly reply: Reply<ProductImport.Outcome> = Reply.task('taskId'); // 202 `{ taskId }`
 *   static override readonly reply: Reply<PetPhotoCreate.Outcome> = Reply.fields('files', 'pet');
 */
import type { RestOutcome, RestReply, RestResponse, TaskStarted } from './rest_types';

/** An Outcome's own fields (without `status` and `elapsedMs`). */
export type OutcomeFields<O extends RestOutcome> = Omit<O, keyof RestOutcome>;

/** The shape of an action's success response. */
export interface Reply<O extends RestOutcome> {
  /** Client: the response → the Outcome's own fields. */
  decode(reply: RestReply): OutcomeFields<O>;
  /** Server: the Outcome → the response (without the status, which is the Outcome's). */
  encode(outcome: O): Omit<RestResponse, 'status'>;
}

type FieldOf<O extends RestOutcome> = keyof OutcomeFields<O> & string;

export const Reply = {
  /** The body is one field of the Outcome. */
  body<O extends RestOutcome>(field: FieldOf<O>): Reply<O> {
    return {
      decode: (reply) => ({ [field]: reply.body }) as OutcomeFields<O>,
      encode: (outcome) => ({ body: outcome[field] }),
    };
  },

  /** No body (204, or a status without content). */
  empty<O extends RestOutcome>(): Reply<O> {
    return {
      decode: () => ({}) as OutcomeFields<O>,
      encode: () => ({}),
    };
  },

  /** The body is an object with these fields of the Outcome, in this order. */
  fields<O extends RestOutcome>(...fields: FieldOf<O>[]): Reply<O> {
    return {
      decode: (reply) => Object.fromEntries(fields.map((field) => [field, (reply.body as Record<string, unknown>)[field]])) as OutcomeFields<O>,
      encode: (outcome) => ({ body: Object.fromEntries(fields.map((field) => [field, outcome[field]])) }),
    };
  },

  /** A slow task was started (202 `{ taskId }`): the field holds its id. */
  task<O extends RestOutcome>(field: FieldOf<O>): Reply<O> {
    return {
      decode: (reply) => ({ [field]: (reply.body as TaskStarted).taskId }) as OutcomeFields<O>,
      encode: (outcome) => ({ body: { taskId: outcome[field] as number } satisfies TaskStarted }),
    };
  },
} as const;
