/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Mensagens da API em it-IT. Cuidado com o apóstrofo do ICU: antes de `{` ele escapa; use ’ ali.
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
