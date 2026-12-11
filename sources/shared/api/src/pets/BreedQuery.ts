/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `GET /breeds` — the breeds (of one species, or all), with the pet count.
 */
import { RestAction } from '../rest_action';
import { query } from '../rest_fields';
import { Reply } from '../rest_reply';
import { text } from '../codecs/index';
import type { RestOutcome, RestRoute } from '../rest_types';
import type { BreedRow } from './pet_types';

/** The breeds. */
export class BreedQuery extends RestAction<BreedQuery.Outcome, BreedQuery> {
  static override readonly route: RestRoute = { method: 'GET', path: '/breeds' };
  static override readonly reply: Reply<BreedQuery.Outcome> = Reply.body('breeds');

  // prettier-ignore
  /** Only those of the species. */
  @query('species', text) species?: string;
}

export namespace BreedQuery {
  export interface Outcome extends RestOutcome {
    /** The breeds. */
    breeds: BreedRow[];
  }
}
