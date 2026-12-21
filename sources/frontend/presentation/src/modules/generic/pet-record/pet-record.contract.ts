/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Contract of the generic pet-record (the pet record), mounted at more than one point of the cube: at
 * `/store/pets/detail` and at `/store/customers/detail/pet`. Mutually exclusive (neither is an ancestor of the
 * other), so both publish the same names without creating two owners (generic pattern).
 */
import type { FlipIntent, ScopeSlot } from 'wdc-cube';
import type { RootPresenter } from '../../root.presenter';
import type { PetRow } from 'petshop-shared-api';

/** Tabs of the pet record, in the bar's order (the first is the default). */
export const PET_RECORD_TABS = ['summary', 'data', 'vaccines', 'medical_notes', 'weight', 'pedigree', 'photos'] as const;

/** Tab of the pet record. */
export type PetRecordTab = (typeof PET_RECORD_TABS)[number];

/** Whoever hosts the record and wants to know when a pet is saved (the customer record, to reload the pets). */
export interface PetRecordHost {
  /** A pet was saved (registration or update), from inside an action of the record: starts its own loads (rule 19). */
  petSaved(pet: PetRow): void;
}

/** What each mount gives the generic one: its keys prove the contract with `implements`. */
export interface PetRecordKeys {
  /** The pet; without it, the record is the registration of a new pet. */
  petId: number | undefined;
  /** The record's tab (closed choice; the default stays out of the address). */
  recordTab: PetRecordTab;
  /** The pet row already at hand (attribute: whoever opened the record passes it, and the record does not wait for the network). */
  pet: PetRow | undefined;
  /** Where the record draws itself. */
  readonly parentSlot: ScopeSlot;
}

/** Descriptor of a mount: returned by an abstract GETTER (it exists before the base constructor). */
export interface PetRecordMount {
  /** Where one came from ("Pets", "Ficha do tutor"), for display. */
  readonly origin: string;
  /** The mount's keys over the intent. */
  keys(app: RootPresenter, intent: FlipIntent): PetRecordKeys;
  /** Goes back to the mount's owner. */
  back(app: RootPresenter): Promise<void>;
  /** The fixed customer of a new pet's registration (the customer record), or `undefined` (chosen in the registration). */
  customerOf(app: RootPresenter, intent: FlipIntent): number | undefined;
  /** Whoever wants to know about the saved pets, if anyone. */
  hostOf(app: RootPresenter, intent: FlipIntent): PetRecordHost | undefined;
  /** Leads to the pet's customer record (or `undefined`, if the mount is already in it). */
  readonly openCustomer: ((app: RootPresenter, customerId: number) => Promise<void>) | undefined;
}
