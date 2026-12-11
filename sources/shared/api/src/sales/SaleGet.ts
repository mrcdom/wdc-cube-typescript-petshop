/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `GET /sales/:id` — a sale, with the items.
 */
import { RestAction } from '../rest_action';
import { path } from '../rest_fields';
import { Reply } from '../rest_reply';
import { id } from '../codecs/index';
import type { RestOutcome, RestRoute } from '../rest_types';
import { SaleErrors, type SaleDetail } from './sale_types';

/** A sale, with the items. */
export class SaleGet extends RestAction<SaleGet.Outcome, SaleGet> {
  static override readonly route: RestRoute = { method: 'GET', path: '/sales/:id' };
  static override readonly reply: Reply<SaleGet.Outcome> = Reply.body('sale');

  // prettier-ignore
  /** The sale. */
  @path('id', id) id!: number;
}

export namespace SaleGet {
  export interface Outcome extends RestOutcome {
    /** The sale, with the items. */
    sale: SaleDetail;
  }

  export const Errors = { NotFound: SaleErrors.NotFound } as const;
}
