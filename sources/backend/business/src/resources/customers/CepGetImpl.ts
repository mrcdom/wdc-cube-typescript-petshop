/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `GET /cep/:cep` on the server: the address from the known ranges; otherwise, 404.
 */
import { CepGet } from 'petshop-shared-api';
import { fail } from '../../rest/resource';
import { cepInfo } from 'petshop-backend-seed';
import { ApiImpl } from '../../rest/api-impl';
import type { ServerSession } from '../../rest/server-session';

export class CepGetImpl extends ApiImpl<CepGet> {
  constructor() {
    super(CepGet);
  }

  async execute(action: CepGet, _session: ServerSession): Promise<CepGet.Outcome> {
    const address = cepInfo(String(action.cep ?? ''));
    if (!address) throw fail(CepGet.Errors.NotFound, 'notFound.cep');
    return action.outcome({ address });
  }
}
