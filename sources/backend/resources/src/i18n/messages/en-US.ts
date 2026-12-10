/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Mensagens da API em en-US.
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
