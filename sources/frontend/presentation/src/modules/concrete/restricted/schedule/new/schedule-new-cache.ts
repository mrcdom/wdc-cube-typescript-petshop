/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * O que o assistente de novo agendamento já tem em mãos (catálogo, de que tutor são os pets, de que
 * consulta são os horários) e, por comparação, o que falta buscar. Controle de carga, não estado de
 * tela: muda só na entrega de uma resposta (`accept`) e quando um 409 invalida os horários
 * (`forgetSlots`), como os campos privados que substituiu. Não toca no scope.
 */
import type { FreeSlot } from '../schedule-query';
import type { NewVisitCatalog, NewVisitFetched, NewVisitNeeds } from './schedule-new-data';

/** O que decide o que falta: as escolhas do assistente e a unidade da agenda. */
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

  /** O que falta buscar para as escolhas, ou `undefined` se nada falta. */
  needs(w: NewVisitWants): NewVisitNeeds | undefined {
    const catalog = !this.catalog;
    const customer = w.customer !== undefined && w.customer !== this.customerFor ? w.customer : undefined;
    const signature = w.reachable >= 4 && w.unitId ? `${w.unitId}|${w.date}|${w.services.join(',')}` : '';
    const slots = signature !== '' && signature !== this.slotsFor ? { signature, unitId: w.unitId!, date: w.date, services: w.services } : undefined;
    return catalog || customer !== undefined || slots ? { catalog, customer, slots } : undefined;
  }

  /** Guarda o que chegou. */
  accept(data: NewVisitFetched): void {
    if (data.catalog) this.catalog = data.catalog;
    if (data.customer) this.customerFor = data.customer.id;
    if (data.slots) {
      this.slotsFor = data.slots.signature;
      this.slots = data.slots.list;
    }
  }

  /** Os horários em mãos não valem mais: a próxima carga os busca de novo. */
  forgetSlots(): void {
    this.slotsFor = '';
  }

  /** O horário livre em mãos com este início e profissional. */
  slotOf(start: string | undefined, professionalId: number | undefined): FreeSlot | undefined {
    return this.slots.find((slot) => slot.start === start && slot.professionalId === professionalId);
  }
}
