/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `GET /img/avatar/:file` on the server: the user's initials and color.
 */
import { AvatarImageGet } from 'petshop-shared-api';
import { ProjectionValues } from 'wdc-framework-domain';
import { avatarSvg } from '../../images/svg';
import { fail, type ResourceDeps } from '../../rest/resource';
import type { ServerSession } from '../../rest/server-session';
import { svgBinary, svgId } from './demo_mapping';

const PV = ProjectionValues.INSTANCE;

export class AvatarImageGetResource extends AvatarImageGet {
  constructor(private readonly deps: ResourceDeps) {
    super();
  }

  override async run(_session: ServerSession): Promise<AvatarImageGet.Outcome> {
    // prettier-ignore
    const user = await this.deps.repo.users.fetchById(svgId(this.pathParams['file']), { id: PV.i64, name: PV.str, initials: PV.str, hue: PV.i32 });

    if (!user) throw fail(AvatarImageGet.Errors.NotFound, 'notFound.user');
    return this.outcome({ image: svgBinary(avatarSvg(user.initials ?? '', user.hue ?? 0, user.name ?? '')) });
  }
}
