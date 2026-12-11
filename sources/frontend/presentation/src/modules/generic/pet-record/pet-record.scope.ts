/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Scope of the pet record (generic): the pet header and the tabs.
 */
import { t } from '../../../i18n/i18n';
import { Observable, observe, Scope } from 'wdc-cube';
import { PET_RECORD_TABS, type PetRecordTab } from './pet-record.contract';

/** Label of each tab. */
export const PET_RECORD_TAB_LABELS: Record<PetRecordTab, string> = {
  get summary() {
    return t('pets.record.tabs.summary');
  },
  get data() {
    return t('pets.record.tabs.data');
  },
  get vaccines() {
    return t('pets.record.tabs.vaccines');
  },
  get medical_notes() {
    return t('pets.record.tabs.medical_notes');
  },
  get weight() {
    return t('pets.record.tabs.weight');
  },
  get pedigree() {
    return t('pets.record.tabs.pedigree');
  },
  get photos() {
    return t('pets.record.tabs.photos');
  },
};

/** The pet record: summary, data, vaccines, medical notes, weight, pedigree and photos. */
@Observable
export class PetRecordScope extends Scope {
  /** Where one came from ("Pets", "Ficha do tutor"). */
  @observe() origin = '';
  /** Pet (from the address); without it, the registration of a new one. */
  @observe() petId?: number;
  @observe() name = '';
  /** "Cão · Labrador". */
  @observe() kindLabel = '';
  /** "Macho · 3 anos · Grande". */
  @observe() detailLabel = '';
  @observe() photoUrl = '';
  @observe() customerId?: number;
  @observe() customerName = '';
  /** The customer record can be opened from here (the pet list mount). */
  @observe() canOpenCustomer = false;
  @observe() loading = false;
  @observe() error?: string;
  /** Active tab (from the address). */
  @observe() recordTab: PetRecordTab = 'summary';
  /** The scope of the active tab. */
  @observe() tabBody?: Scope;

  /** Switches tabs (same place: only the address changes). */
  onSelectTab = Scope.ASYNC_ACTION_ONE<PetRecordTab>();
  /** Goes back to the mount's owner. */
  onBack = Scope.ASYNC_ACTION;
  /** Opens the customer record. */
  onOpenCustomer = Scope.ASYNC_ACTION;
  onRetry = Scope.ASYNC_ACTION;

  /** Registration of a new pet. */
  get isNew(): boolean {
    return this.petId === undefined;
  }

  /** The bar's tabs: on a new registration, only "Data". */
  get tabs(): { code: PetRecordTab; label: string }[] {
    const codes: readonly PetRecordTab[] = this.isNew ? ['data'] : PET_RECORD_TABS;
    return codes.map((code) => ({ code, label: PET_RECORD_TAB_LABELS[code] }));
  }

  /** Position of the active tab in the bar. */
  get tabIndex(): number {
    return Math.max(
      0,
      this.tabs.findIndex((tab) => tab.code === this.recordTab),
    );
  }

  /** Title: the name, or "Novo pet". */
  get title(): string {
    return this.isNew ? t('pets.record.newPet') : this.name || t('pets.record.pet');
  }
}
