/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `GET /img/unit/:file` on the server: the logo from the unit's id and name.
 */
import { UnitLogoGet } from 'petshop-shared-api';
import { unitLogoSvg } from '../../images/svg';
import { fail } from '../../rest/resource';
import { ApiImpl } from '../../rest/api-impl';
import type { ServerSession } from '../../rest/server-session';
import { svgBinary } from './demo_mapping';
import { unitById } from '../shared-data';

export class UnitLogoGetImpl extends ApiImpl<UnitLogoGet> {
  constructor() {
    super(UnitLogoGet);
  }

  async execute(action: UnitLogoGet, session: ServerSession): Promise<UnitLogoGet.Outcome> {
    const unit = await unitById(session.repo, action.id);
    if (!unit) throw fail(UnitLogoGet.Errors.NotFound, 'notFound.unit');
    return action.outcome({ image: svgBinary(unitLogoSvg(unit.id, unit.name)) });
  }
}
