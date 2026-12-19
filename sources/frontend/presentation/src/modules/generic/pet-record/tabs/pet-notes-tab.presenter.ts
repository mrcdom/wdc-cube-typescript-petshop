/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * "Medical notes" tab of the pet record: the notes, most recent first, and the new note with
 * attachments (only a veterinarian or a manager writes).
 */
import { t } from '../../../../i18n/i18n';
import { ChildPresenter, untracked } from 'wdc-cube';
import { ApiError, formatDateTime, reuseRows } from '../../../../domain/index';
import type { PetRecordKeys } from '../pet-record.contract';
import type { PetRecordPresenter } from '../pet-record.presenter';
import { canWriteNotes } from '../pet-record-access';
import type { PetRecordTabPresenter } from '../pet-record-tab';
import { MedicalNoteScope, PetNotesTabScope } from './pet-notes-tab.scope';
import { apiSession, apiUrl } from '../../../../infra/index';
import { FileCreate, MedicalNoteCreate, MedicalNoteQuery, type MedicalNoteRow, type PetRow } from 'petshop-shared-api';

/** Limit of the note text (the server accepts up to 50 thousand). */
const DRAFT_MAX = 50_000;

/** "Medical notes" tab. */
export class PetNotesTabPresenter extends ChildPresenter<PetRecordPresenter, PetNotesTabScope> implements PetRecordTabPresenter<PetNotesTabScope> {
  private pending = 0;
  private loadedFor: number | undefined;

  constructor(owner: PetRecordPresenter) {
    // new object: outside the flip journal (see NEW_SCOPE_NOTE in modules/links.ts)
    super(
      owner,
      untracked(() => new PetNotesTabScope()),
    );
    const s = this.scope;
    s.onSyncDraft = (html) => untracked(() => (s.draft = html.slice(0, DRAFT_MAX)));
    s.onSave = this.action(() => this.save());
    s.onDiscard = this.action(async () => this.discard());
    s.onRemoveAttachment = this.action(async (id: number) => {
      s.draftAttachments = s.draftAttachments.filter((item) => item.id !== id);
    });
    s.onRetry = this.action(() => this.reload());
    // the answer comes in as a turn (`deliver`): the network response does not write loose (rule 19), and a refused
    // file shows in `saveError` instead of escaping as a rejection nobody handles
    s.uploadAttachment = (file, name) =>
      this.deliver(
        new FileCreate({ files: [{ content: file, name }] }).run(apiSession()),
        ({ files: [uploaded] }) => {
          if (!uploaded) throw new Error('The server did not return the file.');
          s.saveError = undefined;
          // the address the server signed (the client never builds a file's)
          s.draftAttachments = [...s.draftAttachments, { id: uploaded.id, name: uploaded.name, url: apiUrl(uploaded.url) }];
        },
        (caught) => this.refused(caught),
      );
  }

  async applyParameters(keys: PetRecordKeys, initialization: boolean): Promise<void> {
    if (initialization) this.scope.canWrite = canWriteNotes(this.owner.app.session?.user.profile);
    const petId = keys.petId;
    if (petId === undefined || petId === this.loadedFor) return;
    this.afterCommit(() => {
      const token = this.begin(petId);
      return this.deliver(
        new MedicalNoteQuery({ id: petId }).run(apiSession()).then((o) => o.notes),
        (list) => this.apply(token, list),
        (caught) => this.fail(token, caught),
      );
    });
  }

  publishParameters(_keys: PetRecordKeys): void {
    // no parameter of its own
  }

  showPet(_pet: PetRow): void {
    // the medical notes come from their own request
  }

  override release(): void {
    this.pending++;
    super.release();
  }

  private discard(): void {
    this.scope.draft = '';
    this.scope.draftAttachments = [];
    this.scope.saveError = undefined;
  }

  private async save(): Promise<void> {
    const s = this.scope;
    const petId = this.loadedFor;
    if (petId === undefined || s.saving || !s.canWrite || !s.hasDraft) return;
    s.saving = true;
    s.saveError = undefined;
    try {
      await new MedicalNoteCreate({ id: petId, fields: { html: s.draft, attachmentIds: s.draftAttachments.map((item) => item.id) } }).run(apiSession());
      this.discard();
      const token = this.begin(petId);
      this.apply(token, (await new MedicalNoteQuery({ id: petId }).run(apiSession())).notes);
    } catch (caught) {
      if (caught instanceof ApiError && (caught.status === 403 || caught.status === 422 || caught.status === 400)) s.saveError = caught.message;
      else throw caught;
    } finally {
      s.saving = false;
    }
  }

  /** A refused upload (the request's fault) shows next to the note; anything else is reported as any action's failure. */
  private refused(caught: unknown): void {
    if (caught instanceof ApiError && caught.status >= 400 && caught.status < 500) this.scope.saveError = caught.message;
    else throw caught;
  }

  private begin(petId: number): number {
    this.loadedFor = petId;
    this.scope.loading = true;
    return ++this.pending;
  }

  private async reload(): Promise<void> {
    const petId = this.loadedFor ?? this.owner.scope.petId;
    if (petId === undefined) return;
    const token = this.begin(petId);
    try {
      this.apply(token, (await new MedicalNoteQuery({ id: petId }).run(apiSession())).notes);
    } catch (caught) {
      this.fail(token, caught);
    }
  }

  private apply(token: number, list: MedicalNoteRow[]): void {
    if (token !== this.pending) return;
    this.scope.loading = false;
    this.scope.error = undefined;
    this.scope.notes = reuseRows(
      this.scope.notes,
      list,
      (note) => note.id,
      (note, reuse) => {
        const row = reuse ?? new MedicalNoteScope();
        row.identity = note.id;
        row.whenLabel = formatDateTime(note.date);
        row.vetName = note.vetName;
        row.html = note.html;
        row.attachments = note.attachments.map((file, index) => ({
          id: file.id,
          name: t('pets.notes.attachment', { n: index + 1 }),
          url: apiUrl(file.url),
        }));
        row.update = this.update;
        return row;
      },
    );
  }

  private fail(token: number, caught: unknown): void {
    if (token !== this.pending) return;
    this.loadedFor = undefined;
    this.scope.loading = false;
    this.scope.error = t('pets.notes.loadFailed', { reason: caught instanceof Error ? caught.message : '' }).trim();
  }
}
