/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * "Summary" tab of the pet record: the data to read at a glance and the next vaccine.
 */
import { t } from '../../../../i18n/i18n';
import { ChildPresenter, untracked } from 'wdc-cube';
import { formatDate, type Vaccine } from '../../../../domain/index';
import { ageLabel, SEX_LABELS, SIZE_LABELS, speciesLabel, todayIso, weightLabel } from '../../../concrete/restricted/pets/pet-vocabulary';
import type { PetRecordKeys } from '../pet-record.contract';
import type { PetRecordPresenter } from '../pet-record.presenter';
import type { PetRecordTabPresenter } from '../pet-record-tab';
import { PetSummaryTabScope } from './pet-summary-tab.scope';
import { apiSession, apiUrl } from '../../../../infra/index';
import { type PetRow, VaccineQuery } from 'petshop-shared-api';

/** The next dose: the nearest one still to be given (overdue or not). */
export function nextDose(vaccines: readonly Vaccine[]): Vaccine | undefined {
  // each vaccine's dose that counts is the one of the most recent application
  const latest = new Map<string, Vaccine>();
  for (const v of vaccines) if (!latest.has(v.name) || latest.get(v.name)!.date < v.date) latest.set(v.name, v);
  return [...latest.values()].filter((v) => v.next).sort((a, b) => a.next!.localeCompare(b.next!))[0];
}

/** "Summary" tab. */
export class PetSummaryTabPresenter extends ChildPresenter<PetRecordPresenter, PetSummaryTabScope> implements PetRecordTabPresenter<PetSummaryTabScope> {
  private pending = 0;
  private loadedFor: number | undefined;

  constructor(owner: PetRecordPresenter) {
    // new object: outside the flip journal (see NEW_SCOPE_NOTE in modules/links.ts)
    super(
      owner,
      untracked(() => new PetSummaryTabScope()),
    );
  }

  async applyParameters(keys: PetRecordKeys, _initialization: boolean): Promise<void> {
    const petId = keys.petId;
    if (petId === undefined || petId === this.loadedFor) return;
    this.afterCommit(() => {
      this.loadedFor = petId;
      const token = ++this.pending;
      return this.deliver(
        new VaccineQuery()
          .id(petId)
          .run(apiSession())
          .then((o) => o.vaccines),
        (list) => this.showVaccines(token, list),
        () => {
          // the failure is not "no vaccines": it says the query was not possible (going back to the tab tries again)
          if (token !== this.pending) return;
          this.loadedFor = undefined;
          this.scope.nextVaccineLabel = t('pets.summary.vaccinesFailed');
          this.scope.vaccineOverdue = false;
        },
      );
    });
  }

  publishParameters(_keys: PetRecordKeys): void {
    // no parameter of its own
  }

  showPet(pet: PetRow): void {
    const s = this.scope;
    const birth = pet.birth ? `${formatDate(pet.birth)} (${ageLabel(pet.birth)})` : t('pets.summary.unknown');
    const last = pet.weights.at(-1);
    s.name = pet.name;
    s.photoUrl = apiUrl(pet.photoUrl);
    s.allergies = pet.allergies;
    s.weightLabel = last ? t('pets.summary.weightAt', { weight: weightLabel(last.grams), date: formatDate(last.date) }) : t('pets.summary.noWeight');
    s.items = [
      { label: t('pets.summary.labels.species'), value: pet.speciesName || speciesLabel(pet.speciesId) },
      { label: t('pets.summary.labels.breed'), value: pet.breedName || t('pets.summary.noBreed') },
      { label: t('pets.summary.labels.size'), value: SIZE_LABELS[pet.size] },
      { label: t('pets.summary.labels.sex'), value: `${SEX_LABELS[pet.sex]}${pet.neutered ? t('pets.summary.neutered') : ''}` },
      { label: t('pets.summary.labels.birth'), value: birth },
      { label: t('pets.summary.labels.coat'), value: pet.coat || '—' },
      { label: t('pets.summary.labels.weight'), value: s.weightLabel },
      { label: t('pets.summary.labels.owner'), value: pet.customerName },
      { label: t('pets.summary.labels.allergies'), value: pet.allergies || t('pets.summary.noAllergies') },
    ];
  }

  override release(): void {
    this.pending++;
    super.release();
  }

  /** The card was saved on the "Vaccines" tab (from inside its action): the next dose follows, with no new load. */
  vaccinesChanged(petId: number, list: Vaccine[]): void {
    this.loadedFor = petId;
    this.showVaccines(++this.pending, list);
  }

  private showVaccines(token: number, list: Vaccine[]): void {
    if (token !== this.pending) return;
    const next = nextDose(list);
    this.scope.nextVaccineLabel = next
      ? t('pets.summary.nextAt', { name: next.name, date: formatDate(next.next) })
      : list.length
        ? t('pets.summary.noPending')
        : t('pets.summary.noVaccines');
    this.scope.vaccineOverdue = !!next && next.next! < todayIso();
  }
}
