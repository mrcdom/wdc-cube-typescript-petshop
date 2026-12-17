/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `GET /pets/:id/pedigree` on the server: the pet with three generations above and the offspring. The ancestors come
 * from one query: a projection nested through `father` and `mother`, three levels deep.
 */
import { PedigreeGet, PetErrors } from 'petshop-shared-api';
import type { PedigreeNode } from 'petshop-shared-api';
import type { Pet } from 'petshop-backend-domain';
import { ProjectionValues } from 'wdc-persistence-domain';
import { fail } from '../../rest/resource';
import { petPhotoUrl } from '../shared-data';
import { childrenOf } from './pet_mapping';
import type { FileUrls } from '../files/file_urls';
import { ApiImpl } from '../../rest/api-impl';
import type { ServerSession } from '../../rest/server-session';

const PV = ProjectionValues.INSTANCE;

/** A pedigree node's fields and, `depth` levels above, its parents'. */
function ancestry(depth: number): Pet {
  const node: Pet = { id: PV.i64, name: PV.str, sex: 'M', breed: { id: PV.i64, name: PV.str }, birth: PV.str, mainPhoto: { id: PV.i64 } };
  if (depth > 0) {
    node.father = ancestry(depth - 1);
    node.mother = ancestry(depth - 1);
  } else {
    node.father = { id: PV.i64 };
    node.mother = { id: PV.i64 };
  }
  return node;
}

/** The pedigree node of a fetched pet (`null` when absent); the parents only `depth` levels above. */
function nodeOf(pet: Pet | undefined, depth: number, urls: FileUrls): PedigreeNode | null {
  if (pet?.id == null) return null;
  const record = { id: pet.id, mainPhotoId: pet.mainPhoto?.id ?? null };
  return {
    id: pet.id,
    name: pet.name ?? '',
    sex: pet.sex ?? 'M',
    breedName: pet.breed?.name ?? '',
    birth: pet.birth ?? null,
    photoUrl: petPhotoUrl(record, urls),
    father: depth > 0 ? nodeOf(pet.father, depth - 1, urls) : null,
    mother: depth > 0 ? nodeOf(pet.mother, depth - 1, urls) : null,
  };
}

export class PedigreeGetImpl extends ApiImpl<PedigreeGet> {
  constructor() {
    super(PedigreeGet);
  }

  async execute(action: PedigreeGet, session: ServerSession): Promise<PedigreeGet.Outcome> {
    const caller = { repo: session.repo };
    const urls = session.server.fileUrls;
    // prettier-ignore
    const pet = await caller.repo.pets.fetchById(action.id, ancestry(3));

    if (!pet) throw fail(PetErrors.NotFound, 'notFound.pet');
    const children = (await childrenOf(caller, pet.id!, { id: PV.i64, name: PV.str, sex: 'M', birth: PV.str, mainPhoto: { id: PV.i64 } })).map((p) => ({
      id: p.id!,
      name: p.name ?? '',
      sex: p.sex ?? 'M',
      birth: p.birth ?? null,
      photoUrl: petPhotoUrl({ id: p.id!, mainPhotoId: p.mainPhoto?.id ?? null }, urls),
    }));
    return action.outcome({ pedigree: { ...nodeOf(pet, 3, urls)!, children } });
  }
}
