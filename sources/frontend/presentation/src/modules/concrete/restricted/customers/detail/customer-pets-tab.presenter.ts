/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * "Pets" tab of the customer record: the pets as cards; opening one leads to the pet record INSIDE the
 * customer record (`detail/pet`, mount of the generic one). Whoever saves a pet notifies the record (`refresh`), which notifies
 * this tab; going back without saving does not reload (rule 17).
 */
import { I18n, t } from '../../../../../i18n/i18n';
import { ChildPresenter, untracked } from 'wdc-cube';
import { petCardOf } from '../../pets/pet-card';
import { reuseRows } from '../../../../../domain/index';
import type { CustomerDetailKeys } from './customer-detail.key';
import type { CustomerDetailPresenter } from './customer-detail.presenter';
import { CustomerPetsTabScope } from './customer-pets-tab.scope';
import type { CustomerTabPresenter } from './customer-tab';
import { CustomerPetKeys } from './pet/customer-pet.key';
import { apiSession } from '../../../../../infra/index';
import { CustomerPetQuery, type CustomerRow, type PetRow } from 'petshop-shared-api';

/** Profiles that register pets. */
const WRITERS = ['manager', 'receptionist', 'veterinarian'];

/** "Pets" tab. */
export class CustomerPetsTabPresenter
  extends ChildPresenter<CustomerDetailPresenter, CustomerPetsTabScope>
  implements CustomerTabPresenter<CustomerPetsTabScope>
{
  /** Request ticket: only counts up (rule 6). */
  private pending = 0;
  /** Which customer the cards at hand (or in progress) belong to. */
  private loadedFor: number | undefined;

  constructor(owner: CustomerDetailPresenter) {
    // new object: outside the flip journal (see NEW_SCOPE_NOTE in modules/links.ts)
    super(
      owner,
      untracked(() => new CustomerPetsTabScope()),
    );
    this.scope.onNew = this.action(() => this.onNew());
    this.scope.onRetry = this.action(() => this.refresh());
  }

  async applyParameters(keys: CustomerDetailKeys, initialization: boolean): Promise<void> {
    if (initialization) this.scope.canCreate = WRITERS.includes(this.owner.app.session?.user.profile ?? '');
    const customerId = keys.customer;
    if (customerId === undefined || customerId === this.loadedFor) return; // the same customer: nothing to fetch
    this.afterCommit(() => {
      const token = this.begin(customerId);
      return this.deliver(
        new CustomerPetQuery()
          .id(customerId)
          .run(apiSession())
          .then((o) => o.pets),
        (rows) => this.apply(token, rows),
        (caught) => this.fail(token, caught),
      );
    });
  }

  publishParameters(_keys: CustomerDetailKeys): void {
    // no parameter of its own
  }

  showCustomer(_row: CustomerRow): void {
    // the pets come from their own request
  }

  /** Reloads the pets (called from inside an action: writes directly, rule 19). */
  async refresh(): Promise<void> {
    const customerId = this.loadedFor ?? this.owner.customerId;
    if (customerId === undefined) return;
    const token = this.begin(customerId);
    try {
      this.apply(token, (await new CustomerPetQuery().id(customerId).run(apiSession())).pets);
    } catch (caught) {
      this.fail(token, caught);
    }
  }

  override release(): void {
    this.pending++; // the response of a request in progress stays quiet
    super.release();
  }

  private begin(customerId: number): number {
    if (customerId !== this.loadedFor) this.scope.pets = [];
    this.loadedFor = customerId;
    this.scope.loading = true;
    return ++this.pending;
  }

  private apply(token: number, rows: PetRow[]): void {
    if (token !== this.pending) return;
    this.scope.loading = false;
    this.scope.error = undefined;
    const sorted = [...rows].sort((a, b) => I18n.INSTANCE.compare(a.name, b.name));
    this.scope.pets = reuseRows(
      this.scope.pets,
      sorted,
      (row) => row.id,
      (row, reuse) => petCardOf(row, reuse, this, (pet) => this.action(() => this.open(pet.id))),
    );
  }

  private fail(token: number, caught: unknown): void {
    if (token !== this.pending) return;
    this.loadedFor = undefined;
    this.scope.loading = false;
    this.scope.error = t('customers.petsTab.loadFailed', { reason: caught instanceof Error ? caught.message : '' }).trim();
  }

  private async open(petId: number): Promise<void> {
    const keys = new CustomerPetKeys(this.owner.app);
    keys.petId = petId;
    await keys.flip();
  }

  private async onNew(): Promise<void> {
    const keys = new CustomerPetKeys(this.owner.app);
    keys.petId = undefined; // no pet: registering a new one, already with the record's customer
    keys.recordTab = undefined;
    await keys.flip();
  }
}
