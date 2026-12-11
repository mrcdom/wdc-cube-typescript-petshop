/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `GET /img/customer/:file` on the server: the name's initials and a color from the id.
 */
import { CustomerImageGet } from 'petshop-shared-api';
import { avatarSvg } from '../../images/svg';
import { fail, type ResourceDeps } from '../../rest/resource';
import type { ServerSession } from '../../rest/server-session';
import { svgBinary, svgId } from './demo_mapping';
import { ProjectionValues } from 'wdc-framework-domain';

const PV = ProjectionValues.INSTANCE;

export class CustomerImageGetResource extends CustomerImageGet {
  constructor(private readonly deps: ResourceDeps) {
    super();
  }

  override async run(_session: ServerSession): Promise<CustomerImageGet.Outcome> {
    // prettier-ignore
    const customer = await this.deps.repo.customers.fetchById(svgId(this.pathParams['file']), { id: PV.i64, name: PV.str });

    if (!customer) throw fail(CustomerImageGet.Errors.NotFound, 'notFound.customer');
    const name = customer.name ?? '';
    const parts = name.split(' ');
    return this.outcome({ image: svgBinary(avatarSvg(`${parts[0]![0]}${parts.at(-1)![0]}`, (customer.id! * 37) % 360, name)) });
  }
}
