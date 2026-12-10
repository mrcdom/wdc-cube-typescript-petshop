/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 */
import type { Criteria, Repository } from 'wdc-framework-domain';

/** O repositório do pet shop: o do framework, mais o que os serviços precisam. */
export interface PetshopRepository<E, C extends Criteria, K> extends Repository<E, C, K> {
  /**
   * Leitura INTERNA do servidor: todas as linhas que atendem ao critério, na ordem pedida, SEM o teto do `RowCap`.
   * Para os serviços que varrem coleções grandes (estoque, vendas, relatórios). Não serve para listar ao cliente.
   */
  list(criteria: C): Promise<E[]>;
  /** Inclui ou substitui pela chave; devolve a entidade como o contexto a vê. */
  save(bean: E): Promise<E>;
  /**
   * Opcional: carimbo de versão da tabela (`owner` identifica a tabela guardada, comum a todos os contextos;
   * `version` muda a cada escrita). A memória oferece; o SQL não (sem carimbo, os caches de `shared-data.ts` não
   * guardam e recalculam sempre).
   */
  version?(): VersionStamp;
}

/** Carimbo de versão de uma tabela (ver `PetshopRepository.version`). */
export interface VersionStamp {
  readonly owner: object;
  readonly version: number;
}
