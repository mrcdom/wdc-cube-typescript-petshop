/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Recursos `/agenda` e `/servicos`: a linha do atendimento, os horários livres, as categorias de
 * serviço e os pedidos de agendamento e de serviço.
 */
import type { Service, Visit } from './model';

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
