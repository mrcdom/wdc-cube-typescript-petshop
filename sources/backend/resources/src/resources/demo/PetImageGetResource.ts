/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `GET /img/pet/:file` on the server: o desenho pela espécie, a cor da pelagem e o grupo da raça.
 */
import { PetImageGet } from 'petshop-shared-api';
import { petSvg } from '../../images/svg';
import { fail, type ResourceDeps } from '../../rest/resource';
import type { ServerSession } from '../../rest/server-session';
import { COAT_COLORS, groupInPortuguese } from 'petshop-backend-domain/seed/taxonomy';
import { svgBinary, svgId } from './demo_mapping';

export class PetImageGetResource extends PetImageGet {
  constructor(private readonly deps: ResourceDeps) {
    super();
  }

  override async run(_session: ServerSession): Promise<PetImageGet.Outcome> {
    const { data } = this.deps;
    const pet = await data.pets.fetchById(svgId(this.pathParams['file']));
    if (!pet) throw fail(PetImageGet.Errors.NotFound, 'notFound.pet');
    const breed = pet.breedId ? await data.breeds.fetchById(pet.breedId) : null;
    const variant = Number(this.queryParams['v'] ?? 0) || 0;
    const svg = petSvg({
      id: pet.id,
      name: pet.name,
      speciesId: pet.speciesId,
      color: COAT_COLORS[pet.coat] ?? '#b08a64',
      group: groupInPortuguese(breed?.group ?? ''),
      variant,
    });
    return this.outcome({ image: svgBinary(svg) });
  }
}
