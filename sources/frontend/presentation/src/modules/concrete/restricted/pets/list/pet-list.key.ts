/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Keys de `/store/pets/list` (Pets): o place e os nomes que ele lê e escreve.
 */
import type { RootPresenter } from '../../../../root.presenter';
import { PetsKeys } from '../pets.key';

// Sem nomes próprios por enquanto; prefixo reservado no plano: 'pl'.

/** Keys de `/store/pets/list`. */
export class PetListKeys extends PetsKeys {
  static override readonly place = PetsKeys.place.child('list', async (app: RootPresenter) => {
    const { PetListPresenter } = await import('./pet-list.presenter');
    return new PetListPresenter(app);
  });
}
