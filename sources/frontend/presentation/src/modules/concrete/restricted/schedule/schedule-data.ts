/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Acesso da agenda à API: a carga (referências, atendimentos e lembretes), remarcar e avançar a
 * situação. Devolve valores e não toca no scope; o presenter decide o que fazer com eles. O único
 * estado é o cache das referências (dados da API, não da tela; uma falha o esquece).
 */
import type { Unit, User, VisitStatus } from '../../../../domain/index';
import { apiSession } from '../../../../infra/index';
import { PetImageGet, ServiceCategoryQuery, UnitQuery, UserQuery, VisitEventCreate, VisitUpdate } from 'petshop-shared-api';
import { queryVisits, type ScheduleQuery, type ServiceCategory, type VisitRow } from './schedule-query';
import { addDays } from './schedule-time';

/** Dados de referência: mudam pouco, carregados uma vez por tela. */
export interface ScheduleReferences {
  units: Unit[];
  users: User[];
  categories: ServiceCategory[];
}

/** O que uma carga traz. */
export interface ScheduleLoaded {
  query: ScheduleQuery;
  refs: ScheduleReferences;
  visits: VisitRow[];
  reminders: VisitRow[];
}

export class ScheduleData {
  private refs: Promise<ScheduleReferences> | undefined;

  /** Referências, atendimentos da consulta e lembretes (agendados de hoje e amanhã), em paralelo. */
  async load(query: ScheduleQuery, today: string): Promise<ScheduleLoaded> {
    const [refs, visits, reminders] = await Promise.all([
      this.references(),
      queryVisits(query),
      queryVisits({ unitId: query.unitId, from: today, to: addDays(today, 1), statuses: 'scheduled' }),
    ]);
    return { query, refs, visits, reminders };
  }

  /** Remarca; devolve o atendimento como o servidor o gravou. */
  async move(id: number, start: string, professionalId: number): Promise<VisitRow> {
    return (await new VisitUpdate().id(id).start(start).professional(professionalId).run(apiSession())).visit;
  }

  /** Avança a situação; devolve o atendimento como o servidor o gravou. */
  async advance(id: number, status: VisitStatus): Promise<VisitRow> {
    return (await new VisitEventCreate().id(id).status(status).note('').run(apiSession())).visit;
  }

  /** Endereço da foto do pet. */
  photoUrl(petId: number): string {
    return new PetImageGet().id(petId).url(apiSession());
  }

  private references(): Promise<ScheduleReferences> {
    if (!this.refs) {
      const session = apiSession();
      this.refs = Promise.all([new UnitQuery().run(session), new UserQuery().run(session), new ServiceCategoryQuery().run(session)]).then(
        ([{ units }, { users }, { categories }]) => ({ units, users, categories }),
      );
      this.refs.catch(() => (this.refs = undefined));
    }
    return this.refs;
  }
}
