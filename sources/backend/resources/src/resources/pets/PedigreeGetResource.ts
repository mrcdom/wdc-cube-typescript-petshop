/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `GET /pets/:id/pedigree` on the server: the pet with three generations above and the offspring.
 */
import { PedigreeGet } from 'petshop-shared-api';
import type { PedigreeNode } from 'petshop-shared-api';
import { pathId, type ResourceDeps } from '../../rest/resource';
import type { Caller } from '../../rest/params';
import { petPhotoUrl } from '../shared-data';
import { childrenOf, findPet } from './pet_mapping';

async function pedigree(caller: Pick<Caller, 'repo'>, id: number | null, depth: number): Promise<PedigreeNode | null> {
  const { repo: data } = caller;
  const pet = id === null ? null : await data.pets.fetchById(id);
  if (!pet) return null;
  return {
    id: pet.id,
    name: pet.name,
    sex: pet.sex,
    breedName: pet.breedId ? ((await data.breeds.fetchById(pet.breedId))?.name ?? '') : '',
    birth: pet.birth,
    photoUrl: petPhotoUrl(pet),
    father: depth > 0 ? await pedigree(caller, pet.fatherId, depth - 1) : null,
    mother: depth > 0 ? await pedigree(caller, pet.motherId, depth - 1) : null,
  };
}
import type { ServerSession } from '../../rest/server-session';

export class PedigreeGetResource extends PedigreeGet {
  constructor(private readonly deps: ResourceDeps) {
    super();
  }

  override async run(_session: ServerSession): Promise<PedigreeGet.Outcome> {
    const caller = { repo: this.deps.repo };
    const pet = await findPet(caller, pathId(this.pathParams['id']));
    const children = (await childrenOf(caller, pet.id)).map((p) => ({ id: p.id, name: p.name, sex: p.sex, birth: p.birth, photoUrl: petPhotoUrl(p) }));
    return this.outcome({ pedigree: { ...(await pedigree(caller, pet.id, 3))!, children } });
  }
}
