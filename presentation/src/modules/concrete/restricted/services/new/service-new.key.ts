/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Keys de `/loja/servicos/novo` (Novo serviço): o place. Sem nomes próprios; a tela de baixo vem pelo
 * atributo das keys de serviços (`screen`).
 */
import type { RootPresenter } from '../../../../root.presenter';
import { ServicesKeys } from '../services.key';

// Sem nomes próprios; prefixo reservado no plano: 'sn'.

/** Keys de `/loja/servicos/novo`. */
export class ServiceNewKeys extends ServicesKeys {
  static override readonly place = ServicesKeys.place.child('novo', async (app: RootPresenter) => {
    const { ServiceNewPresenter } = await import('./service-new.presenter');
    return new ServiceNewPresenter(app);
  });
}
