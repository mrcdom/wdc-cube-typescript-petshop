/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * API messages in it-IT. Mind the ICU apostrophe: before `{` it escapes; use ’ there.
 */
import { apiItIT } from './api/it-IT';
import { fieldsItIT } from './fields/it-IT';
import { subjectsItIT } from './subjects/it-IT';
import type { Messages } from './pt-BR';

export const itIT = {
  ...apiItIT,
  fields: fieldsItIT,
  ...subjectsItIT,
} satisfies Messages;
