/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `GET /pets/:id/medical-notes` on the server: as anotações com o nome de quem escreveu, mais recentes primeiro.
 */
import { MedicalNoteQuery } from 'petshop-shared-api';
import { MedicalNoteCriteria } from 'petshop-backend-domain';
import { pathId, type ResourceDeps } from '../../rest/resource';
import { userName } from '../shared-data';
import { all, findPet } from './pet_mapping';
import type { ServerSession } from '../../rest/server-session';

export class MedicalNoteQueryResource extends MedicalNoteQuery {
  constructor(private readonly deps: ResourceDeps) {
    super();
  }

  override async run(_session: ServerSession): Promise<MedicalNoteQuery.Outcome> {
    const caller = { data: this.deps.data };
    const { data } = caller;
    const pet = await findPet(caller, pathId(this.pathParams['id']));
    const notes = await data.medicalNotes.list(new MedicalNoteCriteria().petId().eq(pet.id));
    return this.outcome({
      notes: await all(
        notes.sort((a, b) => b.date.localeCompare(a.date)),
        async (n) => ({ ...n, vetName: await userName(data, n.vetId) }),
      ),
    });
  }
}
