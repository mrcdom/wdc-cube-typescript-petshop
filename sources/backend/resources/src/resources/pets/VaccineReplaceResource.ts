/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * `PUT /pets/:id/vaccines` no servidor: valida a lista inteira (ids do pet, datas, próxima dose) antes de gravar; as que faltam são excluídas.
 */
import { VaccineReplace } from 'petshop-shared-api';
import type { Vaccine } from 'petshop-shared-api';
import { VaccineCriteria } from 'petshop-backend-domain';
import { invalid } from '../../http';
import { pathId, type ResourceDeps } from '../../rest/resource';
import { int, isoDate, str } from '../../validate';
import { findPet, listBody, vaccinesOf } from './pet_mapping';
import type { ServerSession } from '../../rest/server-session';

export class VaccineReplaceResource extends VaccineReplace {
  constructor(private readonly deps: ResourceDeps) {
    super();
  }

  override async run(_session: ServerSession): Promise<VaccineReplace.Outcome> {
    const caller = { data: this.deps.data };
    const { data } = caller;
    const pet = await findPet(caller, pathId(this.pathParams['id']));
    const list = listBody(this.body);
    const current = await data.vaccines.list(new VaccineCriteria().petId().eq(pet.id));
    const items = list.map((raw) => {
      const o = (typeof raw === 'object' && raw !== null ? raw : {}) as Record<string, unknown>;
      const id = int(o, 'id', { label: 'Id da vacina', required: false });
      if (id !== undefined && !current.some((v) => v.id === id)) throw invalid('customers.vaccineNotOfPet', { id });
      const date = isoDate(o, 'date', { label: 'Data da vacina' });
      const next = o['next'] === null || o['next'] === undefined || o['next'] === '' ? null : isoDate(o, 'next', { label: 'Próxima dose' });
      if (next && next < date) throw invalid('customers.vaccineNextDose');
      return {
        id,
        petId: pet.id,
        name: str(o, 'name', { label: 'Vacina', max: 60 }),
        date,
        batch: str(o, 'batch', { label: 'Lote', required: false, max: 30 }) ?? '',
        next,
      };
    });
    const keep = new Set(items.map((i) => i.id).filter((id) => id !== undefined));
    const drop = current.filter((v) => !keep.has(v.id)).map((v) => v.id);
    if (drop.length) await data.vaccines.delete(new VaccineCriteria().vaccineId().in(drop));
    for (const { id, ...fields } of items) {
      if (id === undefined) await data.vaccines.create(fields);
      else await data.vaccines.save({ id, ...fields } as Vaccine);
    }
    return this.outcome({ vaccines: await vaccinesOf(caller, pet.id) });
  }
}
