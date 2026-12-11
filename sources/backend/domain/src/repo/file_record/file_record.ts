/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 */
/** Uploaded file (photo, attachment, logo); the content lives in the blob storage. */
export interface FileRecord {
  id: number;
  name: string;
  type: string;
  size: number;
  createdAt: string;
  userId: number | null;
}
