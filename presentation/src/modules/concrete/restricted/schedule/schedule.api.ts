/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Acesso aos recursos da agenda: atendimentos, horários livres, linha do tempo e o que as telas da
 * agenda leem de outras áreas (serviços, unidades, profissionais, busca de tutor e os pets dele). As
 * formas de linha são da API (`api/src/resources/shared.ts`); declaradas aqui porque é esta área que
 * as lê.
 */
import type { AnimalSize, Page, Service, Unit, User, Visit, VisitStatus } from '../../../../domain/index';
import { HttpClient } from '../../../../infra/index';

/** Atendimento com os nomes para a agenda (o `VisitRow` da API). */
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

/** Tutor encontrado na busca. */
export interface CustomerHit {
  id: number;
  name: string;
  cpf: string;
  phones: string[];
  petCount: number;
}

/** Pet de um tutor. */
export interface PetHit {
  id: number;
  name: string;
  customerId: number;
  speciesName: string;
  breedName: string;
  size: AnimalSize;
  sex: 'M' | 'F';
  birth: string | null;
  photoUrl: string;
}

/** Filtros da consulta à agenda. */
export interface ScheduleQuery {
  unitId: number;
  from: string;
  to: string;
  professionalId?: number | undefined;
  kind?: string | undefined;
  /** Situações, separadas por vírgula. */
  statuses?: string | undefined;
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

const query = (entries: Record<string, string | number | undefined>) => {
  const params = new URLSearchParams();
  for (const [name, value] of Object.entries(entries)) if (value !== undefined && value !== '') params.set(name, String(value));
  const text = params.toString();
  return text ? `?${text}` : '';
};

/** Recursos da agenda. */
export class ScheduleApi {
  /** A instância usada pelos presenters (os testes a espionam). */
  static readonly INSTANCE = new ScheduleApi();

  readonly #http = HttpClient.INSTANCE;

  /** Atendimentos da unidade no intervalo (datas inclusivas). */
  list(q: ScheduleQuery): Promise<VisitRow[]> {
    const path = `/agenda${query({ unidade: q.unitId, de: q.from, ate: q.to, profissional: q.professionalId, tipo: q.kind, situacao: q.statuses })}`;
    return this.#http.request<VisitRow[]>('GET', path);
  }

  /** Um atendimento. */
  get(id: number): Promise<VisitRow> {
    return this.#http.request<VisitRow>('GET', `/agenda/${id}`);
  }

  /** Horários livres para os serviços na data (de um profissional, ou de todos). */
  free(unitId: number, date: string, serviceIds: readonly number[], professionalId?: number): Promise<FreeSlot[]> {
    const path = `/agenda/livres${query({ unidade: unitId, data: date, servicos: serviceIds.join(','), profissional: professionalId })}`;
    return this.#http.request<FreeSlot[]>('GET', path);
  }

  /** Agenda; conflito de horário: `ApiError` 409. */
  create(visit: NewVisit): Promise<VisitRow> {
    return this.#http.request<VisitRow>('POST', '/agenda', visit);
  }

  /** Move para outro horário ou profissional; conflito: `ApiError` 409. */
  move(id: number, start: string, professionalId: number): Promise<VisitRow> {
    return this.#http.request<VisitRow>('PATCH', `/agenda/${id}`, { start, professionalId });
  }

  /** Grava as observações. */
  saveNotes(id: number, notes: string): Promise<VisitRow> {
    return this.#http.request<VisitRow>('PATCH', `/agenda/${id}`, { notes });
  }

  /** Avança a situação (a máquina de situações; transição recusada: `ApiError` 409). */
  advance(id: number, status: VisitStatus, note: string): Promise<VisitRow> {
    return this.#http.request<VisitRow>('POST', `/agenda/${id}/eventos`, { status, note });
  }

  /** O catálogo de serviços. */
  services(): Promise<Service[]> {
    return this.#http.request<Service[]>('GET', '/servicos');
  }

  /** As categorias de serviço. */
  categories(): Promise<ServiceCategory[]> {
    return this.#http.request<ServiceCategory[]>('GET', '/servicos/categorias');
  }

  /** As unidades (horários de funcionamento e feriados). */
  units(): Promise<Unit[]> {
    return this.#http.request<Unit[]>('GET', '/unidades');
  }

  /** Os usuários (profissionais e quem registrou os eventos). */
  users(): Promise<User[]> {
    return this.#http.request<User[]>('GET', '/usuarios');
  }

  /** Busca tutores por nome, CPF, e-mail ou telefone. */
  searchCustomers(text: string, size: 25 | 50 | 100 = 25): Promise<Page<CustomerHit>> {
    return this.#http.request<Page<CustomerHit>>('GET', `/tutores${query({ q: text.trim(), size, sort: 'name:asc' })}`);
  }

  /** Um tutor. */
  customer(id: number): Promise<CustomerHit> {
    return this.#http.request<CustomerHit>('GET', `/tutores/${id}`);
  }

  /** Os pets de um tutor. */
  petsOf(customerId: number): Promise<PetHit[]> {
    return this.#http.request<PetHit[]>('GET', `/tutores/${customerId}/pets`);
  }

  /** Endereço de uma imagem da API (`img/pet/1.svg`, `arquivos/9`), para a view. */
  assetUrl(path: string): string {
    return `${this.#http.baseUrl}/${path}`;
  }
}
