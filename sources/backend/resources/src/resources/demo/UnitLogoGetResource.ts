/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * `GET /img/unidade/:file` no servidor: o logo pelo id e o nome da unidade.
 */
import { UnitLogoGet } from 'petshop-shared-api';
import { unitLogoSvg } from '../../images/svg';
import { fail, type ResourceDeps } from '../../rest/resource';
import type { ServerSession } from '../../rest/server-session';
import { svgBinary, svgId } from './demo_mapping';

export class UnitLogoGetResource extends UnitLogoGet {
  constructor(private readonly deps: ResourceDeps) {
    super();
  }

  override async run(_session: ServerSession): Promise<UnitLogoGet.Outcome> {
    const unit = await this.deps.data.units.fetchById(svgId(this.pathParams['file']));
    if (!unit) throw fail(UnitLogoGet.Errors.NotFound, 'notFound.unit');
    return this.outcome({ image: svgBinary(unitLogoSvg(unit.id, unit.name)) });
  }
}
