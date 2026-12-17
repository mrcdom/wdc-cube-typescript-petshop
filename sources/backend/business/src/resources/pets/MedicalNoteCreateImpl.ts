/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `POST /pets/:id/medical-notes` on the server: only a veterinarian or a manager (403 before anything else), the pet (404), the sanitized HTML and existing attachments (422). 201.
 */
import { MedicalNoteCreate } from 'petshop-shared-api';
import type { MedicalNote } from 'petshop-backend-domain';
import { ProjectionValues } from 'wdc-persistence-domain';
import { invalid } from '../../http';
import { fail } from '../../rest/resource';
import { sanitizeHtml } from 'petshop-backend-domain/util/text';
import { ints, str } from '../../validate';
import { medicalNoteRowOf } from './medical_note_mapping';
import { findPet } from './pet_mapping';
import { ApiImpl } from '../../rest/api-impl';
import type { ServerSession } from '../../rest/server-session';

const PV = ProjectionValues.INSTANCE;

export class MedicalNoteCreateImpl extends ApiImpl<MedicalNoteCreate> {
  constructor() {
    super(MedicalNoteCreate);
  }

  async execute(action: MedicalNoteCreate, session: ServerSession): Promise<MedicalNoteCreate.Outcome> {
    const caller = { repo: session.repo, user: session.currentUser };
    const { repo, user } = caller;
    if (user.profile !== 'veterinarian' && user.profile !== 'manager') throw fail(MedicalNoteCreate.Errors.VetOnly, 'customers.recordVetOnly');
    const pet = await findPet(caller, action.id, { id: PV.i64 });
    const body = action.fields;
    const html = sanitizeHtml(str(body, 'html', { label: 'note', max: 50_000 }));
    const attachmentIds = ints(body, 'attachmentIds', { label: 'attachments', required: false }) ?? [];
    // prettier-ignore
    for (const id of attachmentIds) if (!(await repo.fileRecords.fetchById(id, { id: PV.i64 }))) throw invalid('customers.attachmentMissing', { id });

    const note: MedicalNote = { pet: { id: pet.id }, date: repo.context.now(), vet: { id: user.id }, html, attachmentIds };
    await repo.medicalNotes.insert(note);
    return action.outcome({ note: medicalNoteRowOf(note, user.name, session.server.fileUrls) }, 201);
  }
}
