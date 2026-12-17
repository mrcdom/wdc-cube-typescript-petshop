/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `GET /pets/:id/medical-notes` on the server: the notes with the author's name, most recent first (one query: the
 * author's name is a field of the projection).
 */
import { MedicalNoteQuery } from 'petshop-shared-api';
import { fetchAll, MedicalNoteCriteria, MedicalNoteOrderBy } from 'petshop-backend-domain';
import { medicalNoteRowOf } from './medical_note_mapping';

import { findPet } from './pet_mapping';
import { ProjectionValues } from 'wdc-persistence-domain';
import { ApiImpl } from '../../rest/api-impl';
import type { ServerSession } from '../../rest/server-session';

const PV = ProjectionValues.INSTANCE;

export class MedicalNoteQueryImpl extends ApiImpl<MedicalNoteQuery> {
  constructor() {
    super(MedicalNoteQuery);
  }

  async execute(action: MedicalNoteQuery, session: ServerSession): Promise<MedicalNoteQuery.Outcome> {
    const caller = { repo: session.repo };
    const pet = await findPet(caller, action.id, { id: PV.i64 });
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
    return action.outcome({ notes: notes.map((n) => medicalNoteRowOf(n, n.vet?.name ?? '', session.server.fileUrls)) });
  }
}
