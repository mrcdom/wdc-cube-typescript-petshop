/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 */
import { Sequence, Table } from 'wdc-persistence-sql';

/** The `medical_notes` table. */
export class EnMedicalNote extends Table {
  static readonly EN_MEDICAL_NOTE = new EnMedicalNote();

  constructor(alias?: string) {
    super('medical_notes', alias);
  }

  readonly ID = this.column<number>('id', { primaryKey: true });
  readonly PET_ID = this.column<number>('pet_id');
  readonly DATE = this.column<string>('date');
  readonly VET_ID = this.column<number>('vet_id');
  readonly HTML = this.column<string>('html');
  readonly HTML_PT = this.column<string | null>('html_pt');
  readonly HTML_IT = this.column<string | null>('html_it');
  /** `jsonb`: the attached files. */
  readonly ATTACHMENT_IDS = this.column<unknown>('attachment_ids');
}

/** The table, without alias (writes). */
export const EN_MEDICAL_NOTE = EnMedicalNote.EN_MEDICAL_NOTE;

/** The key's sequence. */
export const SQ_MEDICAL_NOTE = new Sequence('medical_notes_id_seq');
