/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `POST /pets/:id/photos` on the server: the pet (404), the images in the `file` field stored as in `/files`; the first becomes the main one if there is none. 201.
 */
import { PetPhotoCreate } from 'petshop-shared-api';
import type { Pet } from 'petshop-backend-domain';
import { ProjectionValues } from 'wdc-persistence-domain';
import { storeUploads } from '../files/uploads';
import { petRow } from '../shared-data';
import { findPet } from './pet_mapping';
import { ApiImpl } from '../../rest/api-impl';
import type { ServerSession } from '../../rest/server-session';

const PV = ProjectionValues.INSTANCE;

export class PetPhotoCreateImpl extends ApiImpl<PetPhotoCreate> {
  constructor() {
    super(PetPhotoCreate);
  }

  async execute(action: PetPhotoCreate, session: ServerSession): Promise<PetPhotoCreate.Outcome> {
    const caller = { repo: session.repo, user: session.currentUser };
    const photos: Pet = { id: PV.i64, photos: PV.singletonList({ file: { id: PV.i64 } }), mainPhoto: { id: PV.i64 } };
    const pet = await findPet(caller, action.id, photos);
    const files = await storeUploads(caller, action.files, 'file', /^image\/(png|jpeg|gif|webp)$/);
    const added: Pet = {
      id: pet.id,
      photos: [...(pet.photos ?? []), ...files.map((f) => ({ file: { id: f.id } }))],
      mainPhoto: pet.mainPhoto ?? { id: files[0]!.id },
    };
    await caller.repo.pets.update(added, pet, photos);
    const urls = session.server.fileUrls;
    return action.outcome({ files: files.map((file) => urls.withUrl(file)), pet: (await petRow(caller.repo, pet.id!, urls))! }, 201);
  }
}
