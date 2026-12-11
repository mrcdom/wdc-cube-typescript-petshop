/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * What the new booking wizard already has at hand (catalog, which customer the pets belong to, which
 * query the times belong to) and, by comparison, what is still to fetch. Load control, not screen
 * state: it changes only on the delivery of a response (`accept`) and when a 409 invalidates the times
 * (`forgetSlots`), like the private fields it replaced. It does not touch the scope.
 */
import type { FreeSlot } from '../schedule-query';
import type { NewVisitCatalog, NewVisitFetched, NewVisitNeeds } from './schedule-new-data';

/** What decides what is missing: the wizard's choices and the schedule's unit. */
export interface NewVisitWants {
  customer: number | undefined;
  reachable: number;
  date: string;
  services: number[];
  unitId: number | undefined;
}

export class NewVisitCache {
  catalog: NewVisitCatalog | undefined;
  slots: FreeSlot[] = [];
  private customerFor = 0;
  private slotsFor = '';

  /** What is still to fetch for the choices, or `undefined` if nothing is missing. */
  needs(w: NewVisitWants): NewVisitNeeds | undefined {
    const catalog = !this.catalog;
    const customer = w.customer !== undefined && w.customer !== this.customerFor ? w.customer : undefined;
    const signature = w.reachable >= 4 && w.unitId ? `${w.unitId}|${w.date}|${w.services.join(',')}` : '';
    const slots = signature !== '' && signature !== this.slotsFor ? { signature, unitId: w.unitId!, date: w.date, services: w.services } : undefined;
    return catalog || customer !== undefined || slots ? { catalog, customer, slots } : undefined;
  }

  /** Keeps what arrived. */
  accept(data: NewVisitFetched): void {
    if (data.catalog) this.catalog = data.catalog;
    if (data.customer) this.customerFor = data.customer.id;
    if (data.slots) {
      this.slotsFor = data.slots.signature;
      this.slots = data.slots.list;
    }
  }

  /** The times at hand are no longer valid: the next load fetches them again. */
  forgetSlots(): void {
    this.slotsFor = '';
  }

  /** The free time at hand with this start and professional. */
  slotOf(start: string | undefined, professionalId: number | undefined): FreeSlot | undefined {
    return this.slots.find((slot) => slot.start === start && slot.professionalId === professionalId);
  }
}
