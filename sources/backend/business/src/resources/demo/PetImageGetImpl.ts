/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `GET /img/pet/:file` on the server: the drawing by species, coat color and breed group.
 */
import { PetImageGet } from 'petshop-shared-api';
import { petSvg } from '../../images/svg';
import { fail } from '../../rest/resource';
import { ApiImpl } from '../../rest/api-impl';
import type { ServerSession } from '../../rest/server-session';
import { COAT_COLORS, groupInPortuguese } from 'petshop-backend-seed';
import { svgBinary } from './demo_mapping';
import { ProjectionValues } from 'wdc-persistence-domain';

const PV = ProjectionValues.INSTANCE;

export class PetImageGetImpl extends ApiImpl<PetImageGet> {
  constructor() {
    super(PetImageGet);
  }

  async execute(action: PetImageGet, session: ServerSession): Promise<PetImageGet.Outcome> {
    const { repo } = session;
    // prettier-ignore
    const pet = await repo.pets.fetchById(action.id, {
      id:      PV.i64,
      name:    PV.str,
      species: { id: PV.str },
      coat:    PV.str,
      breed:   { id: PV.i64, group: PV.str },
    });

    if (!pet) throw fail(PetImageGet.Errors.NotFound, 'notFound.pet');
    const variant = action.variant || 0;
    const svg = petSvg({
      id: pet.id!,
      name: pet.name ?? '',
      speciesId: pet.species?.id ?? '',
      color: COAT_COLORS[pet.coat ?? ''] ?? '#b08a64',
      group: groupInPortuguese(pet.breed?.group ?? ''),
      variant,
    });
    return action.outcome({ image: svgBinary(svg) });
  }
}
