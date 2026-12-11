/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `GET /pets/:id/medical-notes` on the server: the notes with the author's name, most recent first (one query: the
 * author's name is a field of the projection).
 */
import { MedicalNoteQuery } from 'petshop-shared-api';
import { fetchAll, MedicalNoteCriteria, MedicalNoteOrderBy } from 'petshop-backend-domain';
import { pathId, type ResourceDeps } from '../../rest/resource';
import { medicalNoteOf } from './medical_note_mapping';

import { findPet } from './pet_mapping';
import { ProjectionValues } from 'wdc-framework-domain';
import type { ServerSession } from '../../rest/server-session';

const PV = ProjectionValues.INSTANCE;

export class MedicalNoteQueryResource extends MedicalNoteQuery {
  constructor(private readonly deps: ResourceDeps) {
    super();
  }

  override async run(_session: ServerSession): Promise<MedicalNoteQuery.Outcome> {
    const caller = { repo: this.deps.repo };
    const pet = await findPet(caller, pathId(this.pathParams['id']), { id: PV.i64 });
    // the record's fields and the author's name
    // prettier-ignore
    const notes = await fetchAll(caller.repo.medicalNotes, new MedicalNoteCriteria()
      .petId().eq(pet.id!)
      .withOrderBy(MedicalNoteOrderBy.MOST_RECENT_FIRST)
      .withProjection({
        id:            PV.i64,
        pet:           { id: PV.i64 },
        date:          PV.str,
        vet:           { id: PV.i64, name: PV.str },
        html:          PV.str,
        attachmentIds: [],
      }));
    return this.outcome({ notes: notes.map((n) => ({ ...medicalNoteOf(n), vetName: n.vet?.name ?? '' })) });
  }
}
