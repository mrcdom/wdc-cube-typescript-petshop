/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Scope of `/store/schedule/new` (New booking): the wizard in five steps — customer, pet,
 * services, time and confirmation.
 */
import { t } from '../../../../../i18n/i18n';
import { Observable, observe, Scope } from 'wdc-cube';
import { formatMoney, formatPhone } from '../../../../../domain/index';
import type { CustomerHit, PetHit } from '../schedule-query';
import { dateTimeAt, durationLabel, longDateLabel, minutesOf, rangeLabel } from '../schedule-time';
import { NOTES_MAX } from '../visit/schedule-visit.scope';
import { SIZE_SHORT_LABELS } from '../../pets/pet-vocabulary';

/** A pet of the customer, ready for the choice card. */
export interface PetChoice extends PetHit {
  /** "Rex ♂". */
  title: string;
  /** "Cão · Vira-lata · M". */
  detail: string;
}

/** A service offered, with the price by the chosen pet's size. */
export interface ServiceChoice {
  id: number;
  name: string;
  categoryName: string;
  minutes: number;
  /** Cents. */
  price: number;
  /** "Banho tradicional · 1h · R$ 60,75". */
  label: string;
}

/** A free time. */
export interface SlotChoice {
  /** Start, ISO. */
  start: string;
  /** "09:15". */
  label: string;
}

/** The free times of a professional. */
export interface SlotGroup {
  professionalId: number;
  professionalName: string;
  slots: SlotChoice[];
  /** "Sandra Batista · 3 horários". */
  label: string;
}

/** Customer option in the search. */
export interface CustomerChoice {
  id: number;
  /** "Maria Souza · (11) 91234-5678". */
  label: string;
}

/** New booking dialog (`/store/schedule/new`). */
@Observable
export class ScheduleNewScope extends Scope {
  @observe() title = t('schedule.new.title');
  /** Step (from the address), from 1 to 5. */
  @observe() step = 1;
  /** The furthest step that what was already chosen allows. */
  @observe() reachable = 1;
  /** Customer (from the address) and their data. */
  @observe() customer?: number;
  @observe() customerInfo?: CustomerHit;
  /** The customer's pets and the chosen one (from the address). */
  @observe() pets: PetChoice[] = [];
  @observe() pet?: number;
  /** Services offered and the chosen ones (from the address). */
  @observe() serviceChoices: ServiceChoice[] = [];
  @observe() services: number[] = [];
  /** Services from different teams (they do not fit in one booking). */
  @observe() servicesError = '';
  /** Date of the times (from the address; default: the schedule's). */
  @observe() date = '';
  /** Today (the minimum date). */
  @observe() today = '';
  /** Professional filter of the times (index in `professionalChoices`, 0 = all). */
  @observe() professionalFilter = 0;
  @observe() professionalChoices: { id: number | undefined; label: string }[] = [];
  /** "From" (mirror of the typing, `HH:MM` or empty). */
  @observe() fromTime = '';
  @observe() slotGroups: SlotGroup[] = [];
  @observe() slotsLoading = false;
  @observe() slotsNote = '';
  /** Chosen time (from the address): start and professional. */
  @observe() start?: string;
  @observe() professional?: number;
  @observe() professionalName = '';
  /** Notes (draft; does not go to the address). */
  @observe() notes = '';
  @observe() loading = false;
  @observe() saving = false;
  /** Why it did not save (kept: explains the failure of a flip, rule 18). */
  @observe({ kept: true }) error = '';

  /** Closes the dialog (back to the place above). */
  onClose = Scope.ASYNC_ACTION;
  /** Goes to a step (1 to 5), if already reachable. */
  onStep = Scope.ASYNC_ACTION_NUMBER;
  onPickCustomer = Scope.ASYNC_ACTION_NUMBER;
  onPickPet = Scope.ASYNC_ACTION_NUMBER;
  onPickServices = Scope.ASYNC_ACTION_ONE<number[]>();
  onPickDate = Scope.ASYNC_ACTION_STRING;
  onPickProfessional = Scope.ASYNC_ACTION_NUMBER;
  onPickSlot = Scope.ASYNC_ACTION_TWO<number, string>();
  onSyncFromTime = Scope.SYNC_ACTION_STRING;
  onSyncNotes = Scope.SYNC_ACTION_STRING;
  onConfirm = Scope.ASYNC_ACTION;

  /**
   * Customer search for the on-demand combo: a query (changes no state), which the view calls on
   * each typed filter. The choice comes back through `onPickCustomer`.
   */
  findCustomers: (text: string) => Promise<CustomerChoice[]> = async () => [];

  /** The chosen customer, for display (empty while their data has not arrived). */
  get customerLabel(): string {
    const info = this.customerInfo;
    // the address (Back) may switch the customer before the load: another one's data does not show
    if (!info || info.id !== this.customer) return '';
    const phone = info.phones[0] ? ` · ${formatPhone(info.phones[0])}` : '';
    return `${info.name}${phone}`;
  }

  get petInfo(): PetChoice | undefined {
    return this.pets.find((pet) => pet.id === this.pet);
  }

  /** Indexes of the chosen services in the offered list. */
  get serviceIndexes(): number[] {
    return this.services.map((id) => this.serviceChoices.findIndex((s) => s.id === id)).filter((i) => i >= 0);
  }

  get chosenServices(): ServiceChoice[] {
    return this.serviceChoices.filter((s) => this.services.includes(s.id));
  }

  get totalMinutes(): number {
    return this.chosenServices.reduce((sum, s) => sum + s.minutes, 0);
  }

  get totalPrice(): number {
    return this.chosenServices.reduce((sum, s) => sum + s.price, 0);
  }

  /** "2 serviços · 1h 30min · R$ 120,00". */
  get servicesSummary(): string {
    const chosen = this.chosenServices;
    if (!chosen.length) return t('schedule.new.noServices');
    const count = t('schedule.new.services', { count: chosen.length });
    return `${count} · ${durationLabel(this.totalMinutes)} · ${formatMoney(this.totalPrice)}`;
  }

  get dateLabel(): string {
    return this.date ? longDateLabel(this.date) : '';
  }

  /** "sexta-feira, 4 de dezembro de 2026, 09:15 – 10:45". */
  get startLabel(): string {
    if (!this.start) return '';
    const end = dateTimeAt(this.start.slice(0, 10), Math.min(minutesOf(this.start) + this.totalMinutes, 24 * 60 - 1));
    return `${longDateLabel(this.start)}, ${rangeLabel(this.start, end)}`;
  }

  /** "12/500". */
  get notesCounter(): string {
    return `${this.notes.length}/${NOTES_MAX}`;
  }

  /** Steps not yet reachable (positions from 0, for the steps panel). */
  get lockedSteps(): number[] {
    const locked: number[] = [];
    for (let step = this.reachable + 1; step <= 5; step++) locked.push(step - 1);
    return locked;
  }

  /** The confirmation summary, in label and value pairs. */
  get summaryRows(): string[][] {
    const pet = this.petInfo;
    return [
      [t('schedule.new.summary.customer'), this.customerLabel],
      [
        t('schedule.new.summary.pet'),
        pet
          ? t('schedule.new.petSummary', {
              name: pet.name,
              species: pet.speciesName,
              breed: pet.breedName ? `, ${pet.breedName}` : '',
              size: SIZE_SHORT_LABELS[pet.size],
            })
          : '',
      ],
      [t('schedule.new.summary.services'), this.chosenServices.map((s) => s.name).join(' + ')],
      [t('schedule.new.summary.when'), this.startLabel],
      [t('schedule.new.summary.professional'), this.professionalName],
      [t('schedule.new.summary.price'), formatMoney(this.totalPrice)],
    ];
  }

  get notesTooLong(): boolean {
    return this.notes.length > NOTES_MAX;
  }

  get canConfirm(): boolean {
    return this.reachable >= 5 && !this.saving && !this.notesTooLong;
  }
}
