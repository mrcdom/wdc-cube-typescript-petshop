/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `GET /img/avatar/:file` on the server: the user's initials and color.
 */
import { AvatarImageGet } from 'petshop-shared-api';
import { ProjectionValues } from 'wdc-persistence-domain';
import { avatarSvg } from '../../images/svg';
import { fail } from '../../rest/resource';
import { ApiImpl } from '../../rest/api-impl';
import type { ServerSession } from '../../rest/server-session';
import { svgBinary } from './demo_mapping';

const PV = ProjectionValues.INSTANCE;

export class AvatarImageGetImpl extends ApiImpl<AvatarImageGet> {
  constructor() {
    super(AvatarImageGet);
  }

  async execute(action: AvatarImageGet, session: ServerSession): Promise<AvatarImageGet.Outcome> {
    // prettier-ignore
    const user = await session.repo.users.fetchById(action.id, { id: PV.i64, name: PV.str, initials: PV.str, hue: PV.i32 });

    if (!user) throw fail(AvatarImageGet.Errors.NotFound, 'notFound.user');
    return action.outcome({ image: svgBinary(avatarSvg(user.initials ?? '', user.hue ?? 0, user.name ?? '')) });
  }
}
