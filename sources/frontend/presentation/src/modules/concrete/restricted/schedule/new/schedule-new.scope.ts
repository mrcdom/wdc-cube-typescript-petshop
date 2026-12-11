/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Scope de `/store/schedule/new` (Novo agendamento): o assistente em cinco passos — tutor, pet,
 * serviços, horário e confirmação.
 */
import { t } from '../../../../../i18n/i18n';
import { Observable, observe, Scope } from 'wdc-cube';
import { formatMoney, formatPhone } from '../../../../../domain/index';
import type { CustomerHit, PetHit } from '../schedule-query';
import { dateTimeAt, durationLabel, longDateLabel, minutesOf, rangeLabel } from '../schedule-time';
import { NOTES_MAX } from '../visit/schedule-visit.scope';
import { SIZE_SHORT_LABELS } from '../../pets/pet-vocabulary';

/** Um pet do tutor, pronto para o cartão de escolha. */
export interface PetChoice extends PetHit {
  /** "Rex ♂". */
  title: string;
  /** "Cão · Vira-lata · M". */
  detail: string;
}

/** Um serviço oferecido, com preço pelo porte do pet escolhido. */
export interface ServiceChoice {
  id: number;
  name: string;
  categoryName: string;
  minutes: number;
  /** Centavos. */
  price: number;
  /** "Banho tradicional · 1h · R$ 60,75". */
  label: string;
}

/** Um horário livre. */
export interface SlotChoice {
  /** Início, ISO. */
  start: string;
  /** "09:15". */
  label: string;
}

/** Os horários livres de um profissional. */
export interface SlotGroup {
  professionalId: number;
  professionalName: string;
  slots: SlotChoice[];
  /** "Sandra Batista · 3 horários". */
  label: string;
}

/** Opção de tutor na busca. */
export interface CustomerChoice {
  id: number;
  /** "Maria Souza · (11) 91234-5678". */
  label: string;
}

/** Diálogo novo agendamento (`/store/schedule/new`). */
@Observable
export class ScheduleNewScope extends Scope {
  @observe() title = t('schedule.new.title');
  /** Passo (do endereço), de 1 a 5. */
  @observe() step = 1;
  /** O passo mais adiantado que o que já foi escolhido permite. */
  @observe() reachable = 1;
  /** Tutor (do endereço) e os dados dele. */
  @observe() customer?: number;
  @observe() customerInfo?: CustomerHit;
  /** Pets do tutor e o escolhido (do endereço). */
  @observe() pets: PetChoice[] = [];
  @observe() pet?: number;
  /** Serviços oferecidos e os escolhidos (do endereço). */
  @observe() serviceChoices: ServiceChoice[] = [];
  @observe() services: number[] = [];
  /** Serviços de equipes diferentes (não cabem num agendamento). */
  @observe() servicesError = '';
  /** Data dos horários (do endereço; padrão: a da agenda). */
  @observe() date = '';
  /** Hoje (a data mínima). */
  @observe() today = '';
  /** Filtro de profissional dos horários (índice em `professionalChoices`, 0 = todos). */
  @observe() professionalFilter = 0;
  @observe() professionalChoices: { id: number | undefined; label: string }[] = [];
  /** "A partir de" (espelho da digitação, `HH:MM` ou vazio). */
  @observe() fromTime = '';
  @observe() slotGroups: SlotGroup[] = [];
  @observe() slotsLoading = false;
  @observe() slotsNote = '';
  /** Horário escolhido (do endereço): início e profissional. */
  @observe() start?: string;
  @observe() professional?: number;
  @observe() professionalName = '';
  /** Observações (rascunho; não vai ao endereço). */
  @observe() notes = '';
  @observe() loading = false;
  @observe() saving = false;
  /** Por que não gravou (mantido: explica a falha de um flip, regra 18). */
  @observe({ kept: true }) error = '';

  /** Fecha o diálogo (volta ao place de cima). */
  onClose = Scope.ASYNC_ACTION;
  /** Vai a um passo (1 a 5), se já alcançável. */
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
   * Busca de tutores para a combo sob demanda: uma consulta (não muda estado), que a view chama a
   * cada filtro digitado. A escolha volta por `onPickCustomer`.
   */
  findCustomers: (text: string) => Promise<CustomerChoice[]> = async () => [];

  /** O tutor escolhido, para leitura (vazio enquanto os dados dele não chegam). */
  get customerLabel(): string {
    const info = this.customerInfo;
    // o endereço (Voltar) pode trocar o tutor antes da carga: os dados de outro não aparecem
    if (!info || info.id !== this.customer) return '';
    const phone = info.phones[0] ? ` · ${formatPhone(info.phones[0])}` : '';
    return `${info.name}${phone}`;
  }

  get petInfo(): PetChoice | undefined {
    return this.pets.find((pet) => pet.id === this.pet);
  }

  /** Índices dos serviços escolhidos na lista oferecida. */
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

  /** Passos ainda não alcançáveis (posições a partir de 0, para o painel de passos). */
  get lockedSteps(): number[] {
    const locked: number[] = [];
    for (let step = this.reachable + 1; step <= 5; step++) locked.push(step - 1);
    return locked;
  }

  /** O resumo da confirmação, em pares rótulo e valor. */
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
