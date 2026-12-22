/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Presenter of `/store/services/new`: creates a service and notifies the services screen (`refresh`);
 * cancelling only closes.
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

/** New service dialog. */
export class ServiceNewPresenter extends CubePresenter<RootPresenter, ServiceNewScope> {
  /** A field, not only in the keys: read from the keys in applyParameters, but release() needs it to remove the dialog. */
  private dialogSlot: ScopeSlot = NOOP_VOID;
  private services: ServicesPresenter | undefined;

  constructor(app: RootPresenter) {
    // outside the journal: see NEW_SCOPE_NOTE in modules/links.ts
    super(
      app,
      untracked(() => new ServiceNewScope()),
    );
  }

  override release(): void {
    // without this, the dialog stays drawn after leaving the path (rule 12); but only if the slot
    // is still its own: from one dialog to another, the new one already holds it when this one leaves (see modules/links.ts)
    if (this.app.scope.dialog === this.scope) this.dialogSlot(undefined);
    super.release();
  }

  override async applyParameters(intent: FlipIntent, initialization: boolean, _last: boolean): Promise<boolean> {
    const keys = new ServiceNewKeys(this.app, intent);
    // on every call: the level above decides the slot and the screen below (rule 1)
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
      await new ServiceCreate({
        fields: {
          name: scope.name.trim(),
          category: category.id,
          minutes: fieldToInt(scope.minutesText)!,
          prices,
          color: category.color,
        },
      }).run(apiSession());
      this.services?.refresh(); // whoever changes the data notifies the list's owner (rule 17)
      await new ServicesKeys(this.app).flip({ replace: true }); // in place of the dialog: Back does not reopen it
    } catch (caught) {
      if (caught instanceof ApiError && (caught.status === 400 || caught.status === 422)) scope.failure = caught.message;
      else throw caught;
    } finally {
      scope.saving = false;
    }
  }

  /** Back to the services screen, as it is (cancelling notifies nobody). */
  protected async onClose(): Promise<void> {
    await new ServicesKeys(this.app).flip({ replace: true }); // closing: in place of the dialog, as Back would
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
