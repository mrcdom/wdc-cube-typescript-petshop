/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Aba "Pets" da ficha do tutor: os pets em cartões; abrir um leva à ficha do pet DENTRO da ficha do
 * tutor (`ficha/pet`, montagem do genérico). Quem salva um pet avisa a ficha (`refresh`), que avisa
 * esta aba; voltar sem salvar não recarrega (regra 17).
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

/** Perfis que cadastram pets. */
const WRITERS = ['manager', 'receptionist', 'veterinarian'];

/** Aba "Pets". */
export class CustomerPetsTabPresenter
  extends ChildPresenter<CustomerDetailPresenter, CustomerPetsTabScope>
  implements CustomerTabPresenter<CustomerPetsTabScope>
{
  /** Ficha de pedido: só conta para cima (regra 6). */
  private pending = 0;
  /** De qual tutor são os cartões em mãos (ou em curso). */
  private loadedFor: number | undefined;

  constructor(owner: CustomerDetailPresenter) {
    // objeto novo: fora do diário do flip (ver NEW_SCOPE_NOTE em modules/links.ts)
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
    if (customerId === undefined || customerId === this.loadedFor) return; // o mesmo tutor: nada a buscar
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
    // sem parâmetro próprio
  }

  showCustomer(_row: CustomerRow): void {
    // os pets vêm do próprio pedido
  }

  /** Recarrega os pets (chamado de dentro de uma ação: escreve direto, regra 19). */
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
    this.pending++; // a resposta de um pedido em curso fica quieta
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
    keys.petId = undefined; // sem pet: o cadastro de um novo, já com o tutor da ficha
    keys.recordTab = undefined;
    await keys.flip();
  }
}
