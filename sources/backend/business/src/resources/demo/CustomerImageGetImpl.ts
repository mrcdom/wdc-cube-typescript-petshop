/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `GET /img/customer/:file` on the server: the name's initials and a color from the id.
 */
import { CustomerImageGet } from 'petshop-shared-api';
import { avatarSvg } from '../../images/svg';
import { fail } from '../../rest/resource';
import { ApiImpl } from '../../rest/api-impl';
import type { ServerSession } from '../../rest/server-session';
import { svgBinary } from './demo_mapping';
import { ProjectionValues } from 'wdc-persistence-domain';

const PV = ProjectionValues.INSTANCE;

export class CustomerImageGetImpl extends ApiImpl<CustomerImageGet> {
  constructor() {
    super(CustomerImageGet);
  }

  async execute(action: CustomerImageGet, session: ServerSession): Promise<CustomerImageGet.Outcome> {
    // prettier-ignore
    const customer = await session.repo.customers.fetchById(action.id, { id: PV.i64, name: PV.str });

    if (!customer) throw fail(CustomerImageGet.Errors.NotFound, 'notFound.customer');
    const name = customer.name ?? '';
    const parts = name.split(' ');
    return action.outcome({ image: svgBinary(avatarSvg(`${parts[0]![0]}${parts.at(-1)![0]}`, (customer.id! * 37) % 360, name)) });
  }
}
