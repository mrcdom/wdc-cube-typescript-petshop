/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Keys of `/store/pets/list` (Pets): the place and the names it reads and writes.
 */
import type { RootPresenter } from '../../../../root.presenter';
import { PetsKeys } from '../pets.key';

// Sem nomes próprios por enquanto; prefixo reservado no plano: 'pl'.

/** Keys of `/store/pets/list`. */
export class PetListKeys extends PetsKeys {
  static override readonly place = PetsKeys.place.child('list', async (app: RootPresenter) => {
    const { PetListPresenter } = await import('./pet-list.presenter');
    return new PetListPresenter(app);
  });
}
