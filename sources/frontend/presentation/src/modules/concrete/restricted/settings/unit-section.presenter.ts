/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Settings section: unit data.
 */
import { untracked } from 'wdc-cube';
import { type Unit } from '../../../../domain/index';
import { UnitGet, UnitLogoGet, UnitUpdate } from 'petshop-shared-api';
import { apiSession } from '../../../../infra/index';
import { t } from '../../../../i18n/i18n';
import { UnitSectionScope } from './section.scope';
import type { SettingsPresenter } from './settings.presenter';
import { message, SectionPresenter } from './section.presenter';

/** Unit data. */
export class UnitSection extends SectionPresenter<UnitSectionScope> {
  constructor(owner: SettingsPresenter) {
    super(owner, () => new UnitSectionScope());
  }

  protected override bind(scope: UnitSectionScope): void {
    scope.onSave = this.action(async () => this.save());
    scope.onLogoChosen = this.action(async (name: string) => {
      this.scope.logoFile = name;
      this.say(t('settings.unit.logoChosen', { name }));
    });
    scope.onSyncName = (value) => untracked(() => (scope.unitName = value));
    scope.onSyncGoal = (value) => untracked(() => (scope.goal = value));
  }

  protected async fetch() {
    return (await new UnitGet({ id: this.owner.unitId }).run(apiSession())).unit;
  }

  protected fill(data: unknown): void {
    const unit = data as Unit;
    this.scope.unitName = unit.name;
    this.scope.city = unit.city;
    this.scope.state = unit.state;
    this.scope.goal = (unit.monthlyGoal / 100).toFixed(2);
    this.scope.logoUrl = new UnitLogoGet({ id: unit.id }).url(apiSession());
  }

  private async save(): Promise<void> {
    const name = this.scope.unitName.trim();
    const goal = Math.round(Number(this.scope.goal) * 100);
    if (name.length < 2) return this.say(t('settings.unit.nameRequired'), true);
    if (!Number.isFinite(goal) || goal < 0) return this.say(t('settings.unit.goalInvalid'), true);
    this.scope.saving = true;
    let saved = false;
    try {
      const { unit } = await new UnitUpdate({ id: this.owner.unitId, fields: { name, monthlyGoal: goal } }).run(apiSession());
      this.fill(unit);
      this.say(t('settings.unit.saved'));
      saved = true;
    } catch (caught) {
      this.say(message(caught), true);
    } finally {
      this.scope.saving = false;
    }
    // the unit name is in the session (the shell's picker): it rereads it; a failure here is the session's, not the
    // save's, and goes to the general notice (the action's guard)
    if (saved) await this.owner.sessionChanged();
  }
}
