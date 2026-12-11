/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The data context of a request: the language in which the repositories deliver and store translatable texts, the
 * demo clock (today and now) and the user. The router builds one per request (`PetshopBackend.open`); in the worker
 * requests are served one at a time, in Nest it travels in an `AsyncLocalStorage`.
 */
import type { User } from 'petshop-shared-api';
import type { Locale } from '../locale';

/** Data context of a request. */
export interface RepoContext {
  /** Request language (`Accept-Language`): translatable texts arrive and are stored in it. */
  readonly locale: Locale;
  /** Today, `YYYY-MM-DD` (demo clock; the tests pin it). */
  today(): string;
  /** Now, `YYYY-MM-DDTHH:MM`, for new records. */
  now(): string;
  /** The token's user; `null` on public routes and before authentication. */
  readonly user: User | null;
}
