/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Keys de `/account`: o conceito público da conta (entrar, recuperar a senha).
 */
import type { RootPresenter } from '../../root.presenter';
import { RootKeys } from '../../root.key';

// Sem nomes próprios por enquanto; prefixo reservado no plano: 'co'.

/** Keys de `/account`. */
export class AccountKeys extends RootKeys {
  static override readonly place = RootKeys.place.child('account', async (app: RootPresenter) => {
    const { AccountPresenter } = await import('./account.presenter');
    return new AccountPresenter(app);
  });
}
