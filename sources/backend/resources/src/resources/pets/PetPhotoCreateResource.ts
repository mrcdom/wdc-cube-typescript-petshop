/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `POST /pets/:id/photos` on the server: the pet (404), the images in the `file` field stored as in `/files`; the first becomes the main one if there is none. 201.
 */
import { PetPhotoCreate } from 'petshop-shared-api';
import { formBody, pathId, type ResourceDeps } from '../../rest/resource';
import { storeUploads } from '../files/uploads';
import { petRow } from '../shared-data';
import { findPet } from './pet_mapping';
import type { ServerSession } from '../../rest/server-session';

export class PetPhotoCreateResource extends PetPhotoCreate {
  constructor(private readonly deps: ResourceDeps) {
    super();
  }

  override async run(session: ServerSession): Promise<PetPhotoCreate.Outcome> {
    const caller = { data: this.deps.data, user: session.currentUser };
    const pet = await findPet(caller, pathId(this.pathParams['id']));
    const files = await storeUploads(caller, formBody(this.body), 'file', /^image\/(png|jpeg|gif|webp)$/);
    const photoIds = [...pet.photoIds, ...files.map((f) => f.id)];
    const updated = await caller.data.pets.save({ ...pet, photoIds, mainPhotoId: pet.mainPhotoId ?? files[0]!.id });
    return this.outcome({ files, pet: await petRow(caller.data, updated) }, 201);
  }
}
