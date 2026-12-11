/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 */
import type { FileRecord } from './file_record';
import type { FileRecordCriteria } from './file_record_criteria';
import type { SequencedRepository } from '../sequenced_repository';

/** Records of the uploaded files (the content lives in the `FileStore`). */
export type FileRecordRepository = SequencedRepository<FileRecord, FileRecordCriteria>;
