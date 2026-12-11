/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Migração 1 (esquema): a tabela `campaigns`.
 */
import { C, seq, idColumn } from './sql-helpers';

/** Os comandos da tabela `campaigns` (sequência, tabela, índices). */
export const campaigns: readonly string[] = [
  ...seq('campaigns'),
  `CREATE TABLE campaigns (
    ${idColumn('campaigns')},
    title text ${C} NOT NULL,
    title_pt text ${C},
    title_it text ${C},
    html text ${C} NOT NULL,
    html_pt text ${C},
    html_it text ${C},
    banner_id bigint,
    audience_filter text ${C} NOT NULL,
    recipient_ids jsonb NOT NULL,
    status text ${C} NOT NULL
  )`,
];
