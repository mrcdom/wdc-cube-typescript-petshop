/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `GET /cep/:cep` on the server: the address from the known ranges; otherwise, 404.
 */
import { CepGet } from 'petshop-shared-api';
import { fail, type ResourceDeps } from '../../rest/resource';
import { cepInfo } from 'petshop-backend-domain/seed/cep';
import type { ServerSession } from '../../rest/server-session';

export class CepGetResource extends CepGet {
  constructor(_deps: ResourceDeps) {
    super();
  }

  override async run(_session: ServerSession): Promise<CepGet.Outcome> {
    const address = cepInfo(String(this.pathParams['cep'] ?? ''));
    if (!address) throw fail(CepGet.Errors.NotFound, 'notFound.cep');
    return this.outcome({ address });
  }
}
