/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Acesso aos recursos da agenda: atendimentos, horários livres, linha do tempo e o que as telas da
 * agenda leem de outras áreas (serviços, unidades, profissionais, busca de tutor e os pets dele). As
 * formas de linha são do contrato (`petshop-contract`).
 */
import type { CustomerRow, FreeSlot, NewVisit, Page, PetRow, Service, ServiceCategory, Unit, User, VisitRow, VisitStatus } from 'petshop-contract';
import { HttpClient } from '../../../../infra/index';

export type { FreeSlot, NewVisit, ServiceCategory, VisitRow };

/** Tutor encontrado na busca (o que a agenda lê da linha de tutor). */
export type CustomerHit = Pick<CustomerRow, 'id' | 'name' | 'cpf' | 'phones' | 'petCount'>;

/** Pet de um tutor (o que a agenda lê da linha de pet). */
export type PetHit = Pick<PetRow, 'id' | 'name' | 'customerId' | 'speciesName' | 'breedName' | 'size' | 'sex' | 'birth' | 'photoUrl'>;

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
