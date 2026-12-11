/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 */

/**
 * A table's version stamp, offered by the in-memory repositories that the shared caches (`memo`) read: `owner`
 * identifies the stored table, shared by all contexts; `version` changes on every write. SQL offers none (without a
 * stamp, the caches keep a value only during the request).
 */
export interface VersionStamp {
  readonly owner: object;
  readonly version: number;
}
