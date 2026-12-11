/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Assunto `schedule` (recursos `/visits` e `/services`): o atendimento e a sua linha do tempo, o serviço do catálogo
 * e a tabela de preços por porte, os horários livres, as categorias de serviço, os pedidos de agendamento e de
 * serviço e os erros do assunto.
 */
import type { AnimalSize } from '../pets/pet_types';
import { restError, RestErrors } from '../rest_error';

/** Situações de um atendimento, na ordem do fluxo. */
export const VISIT_STATUSES = ['scheduled', 'confirmed', 'in_progress', 'ready', 'picked_up', 'cancelled'] as const;
/** Situação de um atendimento. */
export type VisitStatus = (typeof VISIT_STATUSES)[number];

/** Serviço do catálogo. */
export interface Service {
  id: number;
  category: string;
  name: string;
  minutes: number;
  /** Preço por porte, em centavos. */
  prices: Record<AnimalSize, number>;
  color: string;
}

/** Evento da linha do tempo de um atendimento. */
export interface VisitEvent {
  at: string;
  status: VisitStatus;
  userId: number;
  note: string;
}

/** Atendimento na agenda. */
export interface Visit {
  id: number;
  unitId: number;
  petId: number;
  serviceIds: number[];
  professionalId: number;
  start: string;
  end: string;
  status: VisitStatus;
  notes: string;
  events: VisitEvent[];
}

/** Atendimento com os nomes para a agenda. */
export type VisitRow = Visit & {
  petName: string;
  speciesId: string;
  customerId: number;
  customerName: string;
  serviceNames: string[];
  /** Categoria do primeiro serviço (o "tipo" da agenda). */
  category: string;
  /** Cor do primeiro serviço. */
  color: string;
  professionalName: string;
  /** Valor pelo porte do pet, em centavos. */
  price: number;
};

/** Horário livre de um profissional. */
export interface FreeSlot {
  professionalId: number;
  professionalName: string;
  start: string;
  end: string;
}

/** Categoria de serviço (o "tipo" da agenda), com a cor. */
export interface ServiceCategory {
  id: string;
  name: string;
  color: string;
}

/** Pedido de agendamento. */
export interface NewVisit {
  unitId: number;
  petId: number;
  serviceIds: number[];
  professionalId: number;
  start: string;
  notes: string;
}

/** Campos de um serviço novo (ou alterado). */
export type ServiceDraft = Omit<Service, 'id'>;

/** Preços de um serviço (a tabela de preços grava vários de uma vez). */
export interface ServicePrices {
  id: number;
  prices: Record<AnimalSize, number>;
}

/**
 * Erros do assunto. Os específicos têm `reason` (distinguíveis no cliente); os de validação de campo são o genérico
 * `RestErrors.Validation` (a mensagem diz qual campo).
 */
export const ScheduleErrors = {
  /** O atendimento não existe. */
  VisitNotFound: restError(404, 'not_found', 'schedule.visit_not_found', 'atendimento inexistente'),
  /** O serviço não existe. */
  ServiceNotFound: restError(404, 'not_found', 'services.service_not_found', 'serviço inexistente'),
  /** Consulta com o fim antes do início. */
  RangeOrder: restError(400, 'bad_request', 'schedule.range_order', 'intervalo invertido'),
  /** Consulta com intervalo longo demais. */
  RangeMax: restError(400, 'bad_request', 'schedule.range_max', 'intervalo longo demais'),
  /** Lista de serviços da consulta malformada. */
  ServicesParam: restError(400, 'bad_request', 'schedule.services_param', 'parâmetro servicos malformado'),
  /** Nenhum serviço pedido. */
  ServiceRequired: restError(422, 'validation', 'schedule.service_required', 'sem serviço'),
  /** Algum serviço pedido não existe. */
  ServiceMissing: restError(422, 'validation', 'schedule.service_missing', 'serviço inexistente na lista'),
  /** Serviços de profissionais diferentes no mesmo atendimento. */
  MixedProfessionals: restError(422, 'validation', 'schedule.mixed_professionals', 'serviços de perfis diferentes'),
  /** O profissional não presta o serviço. */
  NotProvided: restError(422, 'validation', 'schedule.not_provided', 'profissional não presta o serviço'),
  /** A unidade está fechada na data. */
  Closed: restError(422, 'validation', 'schedule.closed', 'unidade fechada'),
  /** Fora do horário de funcionamento. */
  OutsideHours: restError(422, 'validation', 'schedule.outside_hours', 'fora do horário'),
  /** Agendar em unidade de outro usuário. */
  NotYourUnit: restError(422, 'validation', 'schedule.not_your_unit', 'unidade de outro usuário'),
  /** O pet não existe. */
  PetMissing: restError(422, 'validation', 'schedule.pet_missing', 'pet inexistente'),
  /** O profissional não existe. */
  ProfessionalMissing: restError(422, 'validation', 'schedule.professional_missing', 'profissional inexistente'),
  /** Início no passado. */
  Past: restError(422, 'validation', 'schedule.past', 'início no passado'),
  /** O profissional não trabalha na unidade na data. */
  NotWorking: restError(409, 'conflict', 'schedule.not_working', 'profissional fora da escala'),
  /** O profissional já tem atendimento no horário. */
  Overlap: restError(409, 'conflict', 'schedule.overlap', 'conflito de horário'),
  /** Mover atendimento que já começou (ou terminou). */
  MoveStatus: restError(409, 'conflict', 'schedule.move_status', 'situação não permite mover'),
  /** Transição de situação recusada. */
  Transition: restError(409, 'conflict', 'schedule.transition', 'transição de situação recusada'),
  /** Campo inválido: genérico. */
  Invalid: RestErrors.Validation,
} as const;
