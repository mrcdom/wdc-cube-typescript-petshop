/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * "Weight" tab of the pet record: the weighings come in the pet itself; a new weighing replaces the whole list
 * (`PUT /pets/:id` with `weights`).
 */
import { t } from '../../../../i18n/i18n';
import { ChildPresenter, untracked } from 'wdc-cube';
import { ApiError, formatDate } from '../../../../domain/index';
import { kgNumber, todayIso, weightLabel } from '../../../concrete/restricted/pets/pet-vocabulary';
import type { PetRecordKeys } from '../pet-record.contract';
import type { PetRecordPresenter } from '../pet-record.presenter';
import { canEditPet } from '../pet-record-access';
import type { PetRecordTabPresenter } from '../pet-record-tab';
import { isoOfDate } from './pet-dates';
import { PetWeightTabScope, type WeightPoint } from './pet-weight-tab.scope';
import { apiSession } from '../../../../infra/index';
import { type PetRow, PetUpdate } from 'petshop-shared-api';

/** The weighings for display, in date order, with the change from one to the next. */
export function weightPoints(weights: readonly { date: string; grams: number }[]): WeightPoint[] {
  const sorted = [...weights].sort((a, b) => a.date.localeCompare(b.date));
  return sorted.map((w, i) => {
    const before = sorted[i - 1];
    return {
      date: w.date,
      grams: w.grams,
      kg: w.grams / 1000,
      dateLabel: formatDate(w.date),
      weightLabel: weightLabel(w.grams),
      deltaLabel: before ? t('pets.kg', { value: kgNumber((w.grams - before.grams) / 1000, true) }) : '',
    };
  });
}

/** "Weight" tab. */
export class PetWeightTabPresenter extends ChildPresenter<PetRecordPresenter, PetWeightTabScope> implements PetRecordTabPresenter<PetWeightTabScope> {
  private pet: PetRow | undefined;

  constructor(owner: PetRecordPresenter) {
    // new object: outside the flip journal (see NEW_SCOPE_NOTE in modules/links.ts)
    super(
      owner,
      untracked(() => new PetWeightTabScope()),
    );
    const s = this.scope;
    s.newDate = todayIso();
    s.onSyncDate = (date) => untracked(() => (s.newDate = date ? isoOfDate(date) : ''));
    s.onSyncKg = (text) => untracked(() => (s.newKg = text.slice(0, 8)));
    s.onAdd = this.action(() => this.add());
    s.onRemove = this.action((date: string) => this.remove(date));
  }

  async applyParameters(_keys: PetRecordKeys, initialization: boolean): Promise<void> {
    if (initialization) this.scope.readOnly = !canEditPet(this.owner.app.session?.user.profile);
  }

  publishParameters(_keys: PetRecordKeys): void {
    // no parameter of its own
  }

  showPet(pet: PetRow): void {
    this.pet = pet;
    this.scope.points = weightPoints(pet.weights);
  }

  private async add(): Promise<void> {
    const s = this.scope;
    s.submitted = true;
    const grams = s.newGrams;
    if (!this.pet || s.readOnly || s.saving || grams === undefined || !s.newDate) return;
    // one weighing per day: the one of the same day is replaced
    const weights = [...this.pet.weights.filter((w) => w.date !== s.newDate), { date: s.newDate, grams }];
    if (await this.saveWeights(weights)) {
      s.newKg = '';
      s.submitted = false;
    }
  }

  private async remove(date: string): Promise<void> {
    if (!this.pet || this.scope.readOnly) return;
    await this.saveWeights(this.pet.weights.filter((w) => w.date !== date));
  }

  private async saveWeights(weights: { date: string; grams: number }[]): Promise<boolean> {
    const s = this.scope;
    const pet = this.pet!;
    s.saving = true;
    s.error = undefined;
    try {
      const saved = (await new PetUpdate({ id: pet.id, fields: { weights } }).run(apiSession())).pet;
      await this.owner.petChanged(saved); // the header, the summary and this tab follow
      return true;
    } catch (caught) {
      if (caught instanceof ApiError && (caught.status === 422 || caught.status === 400 || caught.status === 403)) {
        s.error = caught.message;
        return false;
      }
      throw caught;
    } finally {
      s.saving = false;
    }
  }
}
