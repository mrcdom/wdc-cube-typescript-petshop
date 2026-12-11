/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `GET /img/unit/:file` on the server: the logo from the unit's id and name.
 */
import { UnitLogoGet } from 'petshop-shared-api';
import { unitLogoSvg } from '../../images/svg';
import { fail, type ResourceDeps } from '../../rest/resource';
import type { ServerSession } from '../../rest/server-session';
import { svgBinary, svgId } from './demo_mapping';
import { unitById } from '../shared-data';

export class UnitLogoGetResource extends UnitLogoGet {
  constructor(private readonly deps: ResourceDeps) {
    super();
  }

  override async run(_session: ServerSession): Promise<UnitLogoGet.Outcome> {
    const unit = await unitById(this.deps.repo, svgId(this.pathParams['file']));
    if (!unit) throw fail(UnitLogoGet.Errors.NotFound, 'notFound.unit');
    return this.outcome({ image: svgBinary(unitLogoSvg(unit.id, unit.name)) });
  }
}
