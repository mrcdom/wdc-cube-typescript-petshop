/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 */
import { PetshopCriteria } from '../petshop_criteria';
import type { FileRecord } from './file_record';

export class FileRecordCriteria extends PetshopCriteria<FileRecord> {
  readonly #fileId = this.comparable<number>('fileId');
  readonly #userId = this.comparable<number>('userId');
  fileId() {
    return this.#fileId;
  }
  userId() {
    return this.#userId;
  }
}
