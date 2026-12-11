/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Presenter de `/store/services/new`: inclui um serviço e avisa a tela de serviços (`refresh`);
 * cancelar só fecha.
 */
import { t } from '../../../../../i18n/i18n';
import { CubePresenter, NOOP_VOID, untracked, type FlipIntent, type ScopeSlot } from 'wdc-cube';
import { ApiError, SIZES, type AnimalSize } from '../../../../../domain/index';
import { apiSession } from '../../../../../infra/index';
import type { RootPresenter } from '../../../../root.presenter';
import { fieldToCents, fieldToInt } from '../../products/catalog-format';
import { ServiceCategoryQuery, ServiceCreate } from 'petshop-shared-api';
import { ServicesKeys } from '../services.key';
import type { ServicesPresenter } from '../services.presenter';
import { ServiceNewKeys } from './service-new.key';
import { ServiceNewScope } from './service-new.scope';

/** Diálogo de serviço novo. */
export class ServiceNewPresenter extends CubePresenter<RootPresenter, ServiceNewScope> {
  /** Campo, e não só das keys: lido das keys em applyParameters, mas o release() precisa dele para tirar o diálogo. */
  private dialogSlot: ScopeSlot = NOOP_VOID;
  private services: ServicesPresenter | undefined;

  constructor(app: RootPresenter) {
    // fora do diário: ver NEW_SCOPE_NOTE em modules/links.ts
    super(
      app,
      untracked(() => new ServiceNewScope()),
    );
  }

  override release(): void {
    // sem isso, o diálogo continua desenhado depois de sair do caminho (regra 12); mas só se o slot
    // ainda é dele: de um diálogo a outro, o novo já o ocupa quando este sai (ver modules/links.ts)
    if (this.app.scope.dialog === this.scope) this.dialogSlot(undefined);
    super.release();
  }

  override async applyParameters(intent: FlipIntent, initialization: boolean, _last: boolean): Promise<boolean> {
    const keys = new ServiceNewKeys(this.app, intent);
    // em toda chamada: quem decide o slot e a tela de baixo é o nível de cima (regra 1)
    this.dialogSlot = keys.dialogSlot;
    this.services = keys.screen;
    if (initialization) {
      const scope = this.scope;
      scope.onSyncName = (text) => untracked(() => (scope.name = text));
      scope.onSyncMinutes = (text) => untracked(() => (scope.minutesText = text));
      scope.onSyncPrice = (size, text) => untracked(() => (scope.prices = { ...scope.prices, [size]: text }));
      scope.onPickCategory = (index) => untracked(() => (scope.categoryId = scope.categories[index]?.id));
      scope.onSave = this.action(this.onSave);
      scope.onClose = this.action(this.onClose);
      this.afterCommit(() => this.loadCategories());
    }
    this.dialogSlot(this.scope);
    return true;
  }

  protected async onSave(): Promise<void> {
    const scope = this.scope;
    scope.submitted = true;
    if (!scope.valid) return;
    scope.saving = true;
    scope.failure = undefined;
    try {
      const category = scope.categories.find((c) => c.id === scope.categoryId)!;
      const prices = {} as Record<AnimalSize, number>;
      for (const size of SIZES) prices[size] = fieldToCents(scope.prices[size])!;
      await new ServiceCreate()
        .fields({
          name: scope.name.trim(),
          category: category.id,
          minutes: fieldToInt(scope.minutesText)!,
          prices,
          color: category.color,
        })
        .run(apiSession());
      this.services?.refresh(); // quem muda os dados avisa o dono da lista (regra 17)
      await new ServicesKeys(this.app).flip();
    } catch (caught) {
      if (caught instanceof ApiError && (caught.status === 400 || caught.status === 422)) scope.failure = caught.message;
      else throw caught;
    } finally {
      scope.saving = false;
    }
  }

  /** Volta à tela de serviços, como ela está (cancelar não avisa ninguém). */
  protected async onClose(): Promise<void> {
    await new ServicesKeys(this.app).flip();
  }

  private loadCategories(): void {
    const known = this.services?.serviceCategories;
    const answer = known?.length ? Promise.resolve(known) : new ServiceCategoryQuery().run(apiSession()).then((o) => o.categories);
    void this.deliver(
      answer,
      (categories) => {
        this.scope.categories = categories.map((c) => ({ id: c.id, label: c.name, color: c.color }));
      },
      (caught) => this.app.unexpected(t('services.form.categoriesFailed'), caught),
    );
  }
}
