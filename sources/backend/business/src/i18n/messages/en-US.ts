/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * API messages in en-US.
 */
import { apiEnUS } from './api/en-US';
import { fieldsEnUS } from './fields/en-US';
import { subjectsEnUS } from './subjects/en-US';
import type { Messages } from './pt-BR';

export const enUS = {
  ...apiEnUS,
  fields: fieldsEnUS,
  ...subjectsEnUS,
} satisfies Messages;
