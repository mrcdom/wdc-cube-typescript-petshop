/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The `files` subject on the server: the Resources and the rule for storing uploads.
 */
import type { ResourceClass } from '../../rest/resource';
import { FileCreateResource } from './FileCreateResource';
import { FileGetResource } from './FileGetResource';

export { ALLOWED_TYPES, MAX_FILE_BYTES, storeUploads } from './uploads';
export { FILE_URL_BUCKET_SECONDS, FILE_URL_TTL_SECONDS, FileUrls } from './file_urls';
export { FileCreateResource, FileGetResource };

/** The subject's Resources, in the router's lookup order. */
export const FILE_RESOURCES: readonly ResourceClass[] = [FileCreateResource, FileGetResource];
