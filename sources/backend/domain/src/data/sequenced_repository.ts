/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 */
import type { Criteria } from 'wdc-framework-domain';
import type { PetshopRepository } from './petshop_repository';

/** Repositório de chave numérica gerada (a sequência da tabela). */
export interface SequencedRepository<E extends { id: number }, C extends Criteria> extends PetshopRepository<E, C, number> {
  /** Inclui com o próximo id da sequência; devolve a entidade como o contexto a vê. */
  create(fields: Omit<E, 'id'>): Promise<E>;
}
