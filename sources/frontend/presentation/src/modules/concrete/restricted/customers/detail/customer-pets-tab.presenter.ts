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
  /** Which customer the cards at hand (or in progress) belong to. */
  private loadedFor: number | undefined;

  constructor(owner: CustomerDetailPresenter) {
    // new object: outside the flip journal (see NEW_SCOPE_NOTE in modules/links.ts)
    super(
      owner,
      untracked(() => new CustomerPetsTabScope()),
    );
    this.scope.onNew = this.action(() => this.onNew());
    this.scope.onRetry = this.action(async () => this.refresh());
  }

  async applyParameters(keys: CustomerDetailKeys, initialization: boolean): Promise<void> {
    if (initialization) this.scope.canCreate = WRITERS.includes(this.owner.app.session?.user.profile ?? '');
    const customerId = keys.customer;
    if (customerId === undefined || customerId === this.loadedFor) return; // the same customer: nothing to fetch
    this.afterCommit(() => this.load(customerId));
  }

  publishParameters(_keys: CustomerDetailKeys): void {
    // no parameter of its own
  }

  showCustomer(_row: CustomerRow): void {
    // the pets come from their own request
  }

  /** Reloads the pets (whoever saved one notifies, through the record): a load of its own, which holds no click. */
  refresh(): void {
    const customerId = this.loadedFor ?? this.owner.customerId;
    if (customerId !== undefined) this.load(customerId);
  }

  /**
   * Fetches the customer's pets, in a load of its own (rule 19): the last one asked for wins, and it stops when the tab
   * (or the record) is released — an answer for another customer never writes here.
   */
  private load(customerId: number): void {
    const another = customerId !== this.loadedFor;
    this.loadedFor = customerId;
    void this.loadInSteps('pets', async (step) => {
      if (another) this.scope.pets = [];
      this.scope.loading = true;
      let rows: PetRow[];
      try {
        rows = await step(new CustomerPetQuery({ id: customerId }).run(apiSession()).then((o) => o.pets));
      } catch (caught) {
        this.fail(caught);
        return;
      }
      this.apply(rows);
    });
  }

  private apply(rows: PetRow[]): void {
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

  private fail(caught: unknown): void {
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
