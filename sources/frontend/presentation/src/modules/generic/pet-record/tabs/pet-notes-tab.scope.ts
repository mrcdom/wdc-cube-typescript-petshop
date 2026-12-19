/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Scope of the "Medical notes" tab of the pet record: the clinical notes and the new note (with attachments).
 */
import { t } from '../../../../i18n/i18n';
import { Observable, observe, Scope } from 'wdc-cube';

/** An attachment (exam in PDF or image). */
export interface AttachmentItem {
  id: number;
  name: string;
  /** Absolute address to open. */
  url: string;
}

/** A medical note. */
@Observable
export class MedicalNoteScope extends Scope {
  @observe() whenLabel = '';
  @observe() vetName = '';
  /** HTML sanitized by the server (the view sanitizes again when showing it). */
  @observe() html = '';
  @observe() attachments: AttachmentItem[] = [];
}

/** "Medical notes" tab. */
@Observable
export class PetNotesTabScope extends Scope {
  @observe() notes: MedicalNoteScope[] = [];
  @observe() loading = false;
  @observe() error?: string;
  /** The profile writes in the medical notes (veterinarian, manager). */
  @observe() canWrite = false;
  /** The note being edited (the editor's HTML). */
  @observe() draft = '';
  /** Attachments already uploaded for the note being edited. */
  @observe() draftAttachments: AttachmentItem[] = [];
  @observe() saving = false;
  /** Failure when saving or attaching (kept, rule 18). */
  @observe({ kept: true }) saveError?: string;

  /** Mirror of the editor (no guard). */
  onSyncDraft = Scope.SYNC_ACTION_STRING;
  /** Saves the note. */
  onSave = Scope.ASYNC_ACTION;
  /** Discards the note being edited. */
  onDiscard = Scope.ASYNC_ACTION;
  /** Removes an attachment from the note being edited. */
  onRemoveAttachment = Scope.ASYNC_ACTION_NUMBER;
  onRetry = Scope.ASYNC_ACTION;

  /**
   * Uploads an attachment (a service for the file zone): resolves once the answer is applied, never rejects. The
   * accepted attachment enters the note being edited; a refused one shows in `saveError`.
   */
  uploadAttachment: (file: Blob, name: string) => Promise<void> = async () => undefined;

  /** The note has text (the empty editor leaves only markup). */
  get hasDraft(): boolean {
    return (
      this.draft
        .replace(/<[^>]*>/g, '')
        .replace(/&nbsp;/g, ' ')
        .trim().length > 0
    );
  }

  /** "12 anotações". */
  get countLabel(): string {
    return t('pets.notes.count', { count: this.notes.length });
  }
}
