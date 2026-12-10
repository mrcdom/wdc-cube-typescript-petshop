/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Keys de `/loja/pets/lista` (Pets): o place e os nomes que ele lê e escreve.
 */
import type { RootPresenter } from '../../../../root.presenter';
import { PetsKeys } from '../pets.key';

// Sem nomes próprios por enquanto; prefixo reservado no plano: 'pl'.

/** Keys de `/loja/pets/lista`. */
export class PetListKeys extends PetsKeys {
  static override readonly place = PetsKeys.place.child('lista', async (app: RootPresenter) => {
    const { PetListPresenter } = await import('./pet-list.presenter');
    return new PetListPresenter(app);
  });
}
