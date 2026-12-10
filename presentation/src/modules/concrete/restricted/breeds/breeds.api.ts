/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Recursos `/especies` e `/racas`: a taxonomia espécie → grupo → raça, com as contagens de pets.
 */
import type { BreedRow, SpeciesRow } from 'petshop-contract';
import { HttpClient } from '../../../../infra/index';

export type { BreedRow, SpeciesRow };

/** A taxonomia inteira (os dois recursos juntos). */
export interface Taxonomy {
  species: SpeciesRow[];
  breeds: BreedRow[];
}

/** Acesso à taxonomia. */
export class BreedsApi {
  /** A instância usada pelo presenter (os testes a espionam). */
  static readonly INSTANCE = new BreedsApi();

  /** Espécies e raças, num pedido só para quem chama. */
  async taxonomy(): Promise<Taxonomy> {
    const [species, breeds] = await Promise.all([
      HttpClient.INSTANCE.request<SpeciesRow[]>('GET', '/especies'),
      HttpClient.INSTANCE.request<BreedRow[]>('GET', '/racas'),
    ]);
    return { species, breeds };
  }
}
