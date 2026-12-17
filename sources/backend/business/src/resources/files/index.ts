/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The `files` subject on the server: the implementations and the rule for storing uploads.
 */
import type { ApiImpl } from '../../rest/api-impl';
import { FileCreateImpl } from './FileCreateImpl';
import { FileGetImpl } from './FileGetImpl';

export { ALLOWED_TYPES, MAX_FILE_BYTES, storeUploads } from './uploads';
export { FILE_URL_BUCKET_SECONDS, FILE_URL_TTL_SECONDS, FileUrls } from './file_urls';
export { FileCreateImpl, FileGetImpl };

/** The subject's implementations, in the router's lookup order. */
export const FILE_API: readonly ApiImpl[] = [new FileCreateImpl(), new FileGetImpl()];
