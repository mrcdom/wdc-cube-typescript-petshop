/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 */
import type { FileRecord } from './file_record';
import type { FileRecordCriteria } from './file_record_criteria';
import type { SequencedRepository } from '../sequenced_repository';

/** Registros dos arquivos enviados (o conteúdo fica no `FileStore`). */
export type FileRecordRepository = SequencedRepository<FileRecord, FileRecordCriteria>;
