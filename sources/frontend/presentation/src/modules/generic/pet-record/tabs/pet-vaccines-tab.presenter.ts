/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Aba "Vacinas" da ficha do pet: a carteira em mãos é um rascunho (incluir, alterar, excluir linhas)
 * até "Salvar", que troca a lista no servidor de uma vez (`PUT /pets/:id/vaccines`).
 */
import { t } from '../../../../i18n/i18n';
import { ChildPresenter, untracked } from 'wdc-cube';
import { ApiError, formatDate, reuseRows, type Vaccine } from '../../../../domain/index';
import { todayIso } from '../../../concrete/restricted/pets/pet-vocabulary';
import type { PetRecordKeys } from '../pet-record.contract';
import type { PetRecordPresenter } from '../pet-record.presenter';
import { canEditPet } from '../pet-record-access';
import type { PetRecordTabPresenter } from '../pet-record-tab';
import { isoOfDate } from './pet-dates';
import { PetVaccinesTabScope, VaccineRowScope, type DoseStatus, type VaccineInput } from './pet-vaccines-tab.scope';
import { apiSession } from '../../../../infra/index';
import { type PetRow, type VaccineFields, VaccineQuery, VaccineReplace } from 'petshop-shared-api';

/** Dias antes da próxima dose em que ela aparece como "próxima". */
const SOON_DAYS = 30;

/** Um item do rascunho. */
interface Draft extends VaccineFields {
  key: string;
}

/** Situação da próxima dose na data. */
export function doseStatus(next: string | null, today: string): DoseStatus {
  if (!next) return 'no_booster';
  if (next < today) return 'overdue';
  const soon = new Date(`${today}T12:00:00`);
  soon.setDate(soon.getDate() + SOON_DAYS);
  return next <= isoOfDate(soon) ? 'due_soon' : 'up_to_date';
}

const statusLabel = (status: DoseStatus) => t(`pets.vaccines.status.${status}`);

/** Aba "Vacinas". */
export class PetVaccinesTabPresenter extends ChildPresenter<PetRecordPresenter, PetVaccinesTabScope> implements PetRecordTabPresenter<PetVaccinesTabScope> {
  private pending = 0;
  private loadedFor: number | undefined;
  /** O que está gravado (para desfazer). */
  private saved: Draft[] = [];
  /** Linhas novas: `n1`, `n2`... */
  private nextKey = 1;

  constructor(owner: PetRecordPresenter) {
    // new object: outside the flip journal (see NEW_SCOPE_NOTE in modules/links.ts)
    super(
      owner,
      untracked(() => new PetVaccinesTabScope()),
    );
    const s = this.scope;
    s.onCommitRow = this.action(async (input: VaccineInput) => this.commitRow(input));
    s.onDeleteRow = this.action(async (key: string) => this.deleteRow(key));
    s.onSave = this.action(() => this.save());
    s.onDiscard = this.action(async () => this.show(this.saved, false));
    s.onRetry = this.action(() => this.reload());
  }

  async applyParameters(keys: PetRecordKeys, initialization: boolean): Promise<void> {
    if (initialization) this.scope.readOnly = !canEditPet(this.owner.app.session?.user.profile);
    const petId = keys.petId;
    if (petId === undefined || petId === this.loadedFor) return;
    this.afterCommit(() => {
      const token = this.begin(petId);
      return this.deliver(
        new VaccineQuery()
          .id(petId)
          .run(apiSession())
          .then((o) => o.vaccines),
        (list) => this.apply(token, list),
        (caught) => this.fail(token, caught),
      );
    });
  }

  publishParameters(_keys: PetRecordKeys): void {
    // no parameter of its own
  }

  showPet(_pet: PetRow): void {
    // as vacinas vêm do próprio pedido
  }

  override release(): void {
    this.pending++;
    super.release();
  }

  // :: Rascunho

  private drafts(): Draft[] {
    return this.scope.rows.map((row) => ({
      key: String(row.identity),
      ...(row.id !== undefined && { id: row.id }),
      name: row.name,
      date: row.date,
      batch: row.batch,
      next: row.next || null,
    }));
  }

  private commitRow(input: VaccineInput): void {
    if (this.scope.readOnly || this.scope.check(input)) return;
    const list = this.drafts();
    const index = list.findIndex((item) => item.key === input.key);
    const fields = { name: input.name.trim(), date: isoOfDate(input.date!), batch: input.batch.trim(), next: input.next ? isoOfDate(input.next) : null };
    if (index >= 0) list[index] = { ...list[index]!, ...fields };
    else list.unshift({ key: `n${this.nextKey++}`, ...fields }); // linha incluída pela grade
    this.show(list, true);
  }

  private deleteRow(key: string): void {
    if (this.scope.readOnly) return;
    this.show(
      this.drafts().filter((item) => item.key !== key),
      true,
    );
  }

  private show(list: readonly Draft[], dirty: boolean): void {
    const today = todayIso();
    const sorted = [...list].sort((a, b) => b.date.localeCompare(a.date));
    this.scope.rows = reuseRows(
      this.scope.rows,
      sorted,
      (item) => item.key,
      (item, reuse) => {
        const row = reuse ?? new VaccineRowScope();
        row.identity = item.key;
        row.id = item.id;
        row.name = item.name;
        row.date = item.date;
        row.batch = item.batch;
        row.next = item.next ?? '';
        row.status = doseStatus(item.next, today);
        row.statusLabel = item.next ? t('pets.vaccines.statusAt', { status: statusLabel(row.status), date: formatDate(item.next) }) : statusLabel(row.status);
        row.update = this.update;
        return row;
      },
    );
    this.scope.dirty = dirty;
    if (!dirty) this.scope.saveError = undefined;
  }

  private async save(): Promise<void> {
    const s = this.scope;
    const petId = this.loadedFor;
    if (petId === undefined || s.saving || s.readOnly || !s.dirty) return;
    s.saving = true;
    s.saveError = undefined;
    try {
      const list = (
        await new VaccineReplace()
          .id(petId)
          .vaccines(this.drafts().map(({ key: _key, ...fields }) => fields))
          .run(apiSession())
      ).vaccines;
      this.apply(++this.pending, list);
      this.owner.vaccinesSaved(petId, list); // o resumo mostra a próxima dose
    } catch (caught) {
      if (caught instanceof ApiError && (caught.status === 422 || caught.status === 400 || caught.status === 403)) s.saveError = caught.message;
      else throw caught;
    } finally {
      s.saving = false;
    }
  }

  // :: Loading

  private begin(petId: number): number {
    this.loadedFor = petId;
    this.scope.loading = true;
    return ++this.pending;
  }

  private async reload(): Promise<void> {
    const petId = this.loadedFor ?? this.owner.scope.petId;
    if (petId === undefined) return;
    const token = this.begin(petId);
    try {
      this.apply(token, (await new VaccineQuery().id(petId).run(apiSession())).vaccines);
    } catch (caught) {
      this.fail(token, caught);
    }
  }

  private apply(token: number, list: Vaccine[]): void {
    if (token !== this.pending) return;
    this.scope.loading = false;
    this.scope.error = undefined;
    this.saved = list.map((v) => ({ key: `v${v.id}`, id: v.id, name: v.name, date: v.date, batch: v.batch, next: v.next }));
    this.show(this.saved, false);
  }

  private fail(token: number, caught: unknown): void {
    if (token !== this.pending) return;
    this.loadedFor = undefined;
    this.scope.loading = false;
    this.scope.error = t('pets.vaccines.loadFailed', { reason: caught instanceof Error ? caught.message : '' }).trim();
  }
}
