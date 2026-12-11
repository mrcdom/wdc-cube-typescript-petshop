/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `GET /cep/:cep` — the address of a CEP (8 digits) and the city's unit; outside the known ranges, 404.
 */
import { RestAction } from '../rest_action';
import { path } from '../rest_fields';
import { Reply } from '../rest_reply';
import { text } from '../codecs/index';
import type { RestOutcome, RestRoute } from '../rest_types';
import { CustomerErrors, type CepAddress } from './customer_types';

/** The address of a CEP. */
export class CepGet extends RestAction<CepGet.Outcome, CepGet> {
  static override readonly route: RestRoute = {
    method: 'GET',
    path: '/cep/:cep',
  };
  static override readonly reply: Reply<CepGet.Outcome> = Reply.body('address');

  // prettier-ignore
  /** The CEP (8 digits). */
  @path('cep', text) cep!: string;
}

export namespace CepGet {
  export interface Outcome extends RestOutcome {
    /** The address. */
    address: CepAddress;
  }

  export const Errors = {
    NotFound: CustomerErrors.CepNotFound,
  } as const;
}
