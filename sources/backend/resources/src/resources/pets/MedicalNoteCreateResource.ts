/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `POST /pets/:id/medical-notes` on the server: only a veterinarian or a manager (403 before anything else), the pet (404), the sanitized HTML and existing attachments (422). 201.
 */
import { MedicalNoteCreate } from 'petshop-shared-api';
import { invalid } from '../../http';
import { fail, objectBody, pathId, type ResourceDeps } from '../../rest/resource';
import { sanitizeHtml } from 'petshop-backend-domain/util/text';
import { ints, str } from '../../validate';
import { findPet } from './pet_mapping';
import type { ServerSession } from '../../rest/server-session';

export class MedicalNoteCreateResource extends MedicalNoteCreate {
  constructor(private readonly deps: ResourceDeps) {
    super();
  }

  override async run(session: ServerSession): Promise<MedicalNoteCreate.Outcome> {
    const caller = { data: this.deps.data, user: session.currentUser };
    const { data, user } = caller;
    if (user.profile !== 'veterinarian' && user.profile !== 'manager') throw fail(MedicalNoteCreate.Errors.VetOnly, 'customers.recordVetOnly');
    const pet = await findPet(caller, pathId(this.pathParams['id']));
    const body = objectBody(this.body);
    const html = sanitizeHtml(str(body, 'html', { label: 'note', max: 50_000 }));
    const attachmentIds = ints(body, 'attachmentIds', { label: 'attachments', required: false }) ?? [];
    for (const id of attachmentIds) if (!(await data.fileRecords.fetchById(id))) throw invalid('customers.attachmentMissing', { id });
    const note = await data.medicalNotes.create({ petId: pet.id, date: data.context.now(), vetId: user.id, html, attachmentIds });
    return this.outcome({ note: { ...note, vetName: user.name } }, 201);
  }
}
