/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Seção das Configurações: usuários e perfis.
 */
import { profileLabel, type User } from '../../../../domain/index';
import { UserQuery } from 'petshop-shared-api';
import { apiSession } from '../../../../infra/index';
import { I18n, t } from '../../../../i18n/i18n';
import { UsersSectionScope } from './section.scope';
import type { SettingsPresenter } from './settings.presenter';
import { SettingsUserKeys } from './user/settings-user.key';
import { SectionPresenter } from './section.presenter';

/** Usuários e perfis. */
export class UsersSection extends SectionPresenter<UsersSectionScope> {
  constructor(owner: SettingsPresenter) {
    super(owner, () => new UsersSectionScope());
  }

  protected override bind(scope: UsersSectionScope): void {
    scope.onOpenUser = this.action(async (id: number) => {
      const keys = new SettingsUserKeys(this.owner.app);
      keys.user = id;
      await keys.flip();
    });
    scope.onNewUser = this.action(async () => {
      await new SettingsUserKeys(this.owner.app).flip();
    });
  }

  /** A lista não depende da unidade. */
  protected override signature(): string {
    return 'todos';
  }

  protected async fetch() {
    return (await new UserQuery().run(apiSession())).users;
  }

  protected fill(data: unknown): void {
    const units = this.owner.app.session?.units ?? [];
    const unitName = (id: number) => units.find((unit) => unit.id === id)?.name ?? t('settings.unit.fallback', { id: String(id) });
    this.scope.rows = (data as User[])
      .map((user) => ({
        id: user.id,
        name: user.name,
        login: user.login,
        profile: profileLabel(user.profile),
        units: user.unitIds.map(unitName).join(', '),
      }))
      .sort((a, b) => I18n.INSTANCE.compare(a.name, b.name));
  }
}
