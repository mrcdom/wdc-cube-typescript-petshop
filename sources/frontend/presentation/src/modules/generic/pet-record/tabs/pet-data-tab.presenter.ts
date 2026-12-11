/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * "Data" tab of the pet record: the registration of a new pet (with the mount's fixed customer, or chosen
 * in the picker) or the update of the pet at hand.
 */
import { I18n, t } from '../../../../i18n/i18n';
import { ChildPresenter, untracked } from 'wdc-cube';
import { CustomerPickerPresenter, customerOptionLabel } from '../../../../components/customer-picker/customer-picker.presenter';
import { ApiError, SIZES } from '../../../../domain/index';
import { SPECIES_IDS } from '../../../concrete/restricted/pets/pet-vocabulary';
import type { PetRecordKeys } from '../pet-record.contract';
import type { PetRecordPresenter } from '../pet-record.presenter';
import { canEditPet } from '../pet-record-access';
import type { PetRecordTabPresenter } from '../pet-record-tab';
import { ALLERGIES_MAX, PetDataTabScope } from './pet-data-tab.scope';
import { apiSession } from '../../../../infra/index';
import { BreedQuery, CustomerGet, PetCreate, type PetFields, type PetRow, PetUpdate } from 'petshop-shared-api';

const isoOf = (date: Date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;

/** "Data" tab. */
export class PetDataTabPresenter extends ChildPresenter<PetRecordPresenter, PetDataTabScope> implements PetRecordTabPresenter<PetDataTabScope> {
  private readonly picker: CustomerPickerPresenter;
  private pet: PetRow | undefined;
  /** Ticket of the breeds request (rule 6). */
  private breedsPending = 0;
  private readonly loadBreeds: () => Promise<void>;
  private readonly describeCustomer: () => Promise<void>;

  constructor(owner: PetRecordPresenter) {
    // new object: outside the flip journal (see NEW_SCOPE_NOTE in modules/links.ts)
    super(
      owner,
      untracked(() => new PetDataTabScope()),
    );
    const s = this.scope;
    this.picker = new CustomerPickerPresenter(this, {
      onChange: async (id: number) => this.pickCustomer(id),
      onClear: async () => this.pickCustomer(undefined),
    });
    this.picker.scope.caption = t('pets.data.owner');
    this.loadBreeds = this.action(() => this.fetchBreeds());
    this.describeCustomer = this.action(() => this.fetchCustomerLabel());
    s.onSave = this.action(() => this.onSave());
    s.onCancel = this.action(async () => this.onCancel());

    // mirrors of the typing: immediate, outside the journal (rule 18)
    // only an actual change marks the draft (the field echoes the value when bound)
    const snapshot = () => [s.name, s.speciesId, s.breedId, s.size, s.sex, s.coat, s.birth, s.neutered, s.allergies].join('|');
    const mirror = (write: () => void) =>
      untracked(() => {
        const before = snapshot();
        write();
        if (snapshot() !== before) s.dirty = true;
      });
    s.onSyncName = (text) => mirror(() => (s.name = text.slice(0, 40)));
    s.onSyncSpecies = (index) => {
      const species = SPECIES_IDS[index] ?? '';
      if (species === s.speciesId) return;
      mirror(() => {
        s.speciesId = species;
        s.breedId = null;
        s.breeds = [];
      });
      void this.loadBreeds();
    };
    s.onSyncBreed = (index) => mirror(() => (s.breedId = index <= 0 ? null : (s.breeds[index - 1]?.id ?? null)));
    s.onSyncSize = (index) => mirror(() => (s.size = SIZES[index] ?? s.size));
    s.onSyncSex = (sex) => mirror(() => (s.sex = sex));
    s.onSyncCoat = (text) => mirror(() => (s.coat = text.slice(0, 40)));
    s.onSyncBirth = (date) => mirror(() => (s.birth = date ? isoOf(date) : ''));
    s.onSyncNeutered = (value) => mirror(() => (s.neutered = value));
    s.onSyncAllergies = (text) => mirror(() => (s.allergies = text.slice(0, ALLERGIES_MAX)));
  }

  async applyParameters(keys: PetRecordKeys, initialization: boolean): Promise<void> {
    if (!initialization) return;
    const s = this.scope;
    s.readOnly = !canEditPet(this.owner.app.session?.user.profile);
    if (keys.petId === undefined) {
      // new registration: the customer is the mount's, or chosen here
      s.isNew = true;
      this.clear();
      const fixed = this.owner.fixedCustomerId;
      s.customerId = fixed;
      s.customerPicker = fixed === undefined ? this.picker.scope : undefined;
      if (fixed !== undefined) void this.describeCustomer();
    }
  }

  publishParameters(_keys: PetRecordKeys): void {
    // no parameter of its own
  }

  showPet(pet: PetRow): void {
    // a reload of the same pet does not erase what is being edited
    if (this.pet?.id === pet.id && this.scope.dirty) return;
    this.pet = pet;
    const s = this.scope;
    s.isNew = false;
    s.customerPicker = undefined;
    s.customerId = pet.customerId;
    s.customerLabel = pet.customerName;
    s.name = pet.name;
    const speciesChanged = s.speciesId !== pet.speciesId;
    s.speciesId = pet.speciesId;
    s.breedId = pet.breedId;
    s.size = pet.size;
    s.sex = pet.sex;
    s.coat = pet.coat;
    s.birth = pet.birth ?? '';
    s.neutered = pet.neutered;
    s.allergies = pet.allergies;
    s.submitted = false;
    s.dirty = false;
    s.error = undefined;
    if (speciesChanged || !s.breeds.length) void this.loadBreeds();
  }

  override release(): void {
    this.breedsPending++;
    super.release();
  }

  private clear(): void {
    const s = this.scope;
    s.name = '';
    s.speciesId = 'dog';
    s.breedId = null;
    s.size = 'M';
    s.sex = 'M';
    s.coat = '';
    s.birth = '';
    s.neutered = false;
    s.allergies = '';
    s.submitted = false;
    s.dirty = false;
    void this.loadBreeds();
  }

  private async fetchBreeds(): Promise<void> {
    const species = this.scope.speciesId;
    if (!species) return;
    const token = ++this.breedsPending;
    this.scope.loadingBreeds = true;
    try {
      const list = (await new BreedQuery({ species }).run(apiSession())).breeds;
      if (token !== this.breedsPending) return;
      this.scope.breeds = list.map((breed) => ({ id: breed.id, label: breed.name })).sort((a, b) => I18n.INSTANCE.compare(a.label, b.label));
    } finally {
      if (token === this.breedsPending) this.scope.loadingBreeds = false;
    }
  }

  private async fetchCustomerLabel(): Promise<void> {
    const id = this.scope.customerId;
    if (id === undefined) return;
    const row = (await new CustomerGet({ id }).run(apiSession())).customer;
    if (this.scope.customerId === id) this.scope.customerLabel = customerOptionLabel(row);
  }

  private async pickCustomer(id: number | undefined): Promise<void> {
    this.scope.customerId = id;
    this.scope.dirty = true;
  }

  private read(): PetFields {
    const s = this.scope;
    return {
      customerId: s.customerId!,
      name: s.name.trim(),
      speciesId: s.speciesId,
      breedId: s.breedId,
      size: s.size,
      sex: s.sex,
      coat: s.coat.trim(),
      birth: s.birth || null,
      neutered: s.neutered,
      allergies: s.allergies.trim(),
    };
  }

  private async onSave(): Promise<void> {
    const s = this.scope;
    s.submitted = true;
    if (s.saving || s.readOnly || !s.valid) return;
    s.saving = true;
    s.error = undefined;
    try {
      if (s.isNew) {
        const created = (await new PetCreate({ fields: this.read() }).run(apiSession())).pet;
        s.dirty = false;
        this.pet = created;
        await this.owner.petCreated(created);
      } else if (this.pet) {
        const saved = (await new PetUpdate({ id: this.pet.id, fields: this.read() }).run(apiSession())).pet;
        s.dirty = false;
        this.pet = saved;
        await this.owner.petChanged(saved);
      }
    } catch (caught) {
      if (caught instanceof ApiError && (caught.status === 422 || caught.status === 400 || caught.status === 409 || caught.status === 403)) {
        s.error = caught.message;
      } else {
        throw caught;
      }
    } finally {
      s.saving = false;
    }
  }

  private onCancel(): void {
    if (this.pet) {
      this.scope.dirty = false;
      this.showPet(this.pet);
    } else {
      void this.owner.scope.onBack();
    }
  }
}
