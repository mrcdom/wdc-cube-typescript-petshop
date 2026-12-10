/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Os critérios da coleção `usuarios` sobre a tabela em memória.
 */
import { anyItem } from './any-item';
import type { QueryMapping, Row } from './query-mapping';

export const usuarios: QueryMapping<'usuarios'> = () => (b) =>
  b
    .addCriterion('userId', (r: Row<'usuarios'>) => r.id)
    .addCriterion('login', (r: Row<'usuarios'>) => r.login)
    .addCriterion('profile', (r: Row<'usuarios'>) => r.profile)
    .addCriterionCondition(
      'unitId',
      anyItem((r: Row<'usuarios'>) => r.unitIds),
    );
