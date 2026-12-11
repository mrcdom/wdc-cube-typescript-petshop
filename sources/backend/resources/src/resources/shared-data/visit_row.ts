/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Visit row.
 */
import type { Visit, VisitRow } from 'petshop-shared-api';
import type { PetshopRepo } from 'petshop-backend-domain';
import { Translator } from '../../i18n/i18n';
import { userName } from './user_name';
import { ProjectionValues } from 'wdc-framework-domain';

const PV = ProjectionValues.INSTANCE;

/** Visit row. */
export async function visitRow(repo: PetshopRepo, visit: Visit): Promise<VisitRow> {
  const pet = await repo.pets.fetchById(visit.petId, { id: PV.i64, name: PV.str, species: { id: PV.str }, size: 'M', customer: { id: PV.i64, name: PV.str } });
  const customer = pet?.customer?.id != null ? pet.customer : null;
  const services = (await Promise.all(visit.serviceIds.map((id) => repo.services.fetchById(id)))).filter((s) => s !== null);
  return {
    ...visit,
    petName: pet?.name ?? Translator.of(repo.context.locale).t('fallback.deleted'),
    speciesId: pet?.species?.id ?? '',
    customerId: customer?.id ?? 0,
    customerName: customer?.name ?? '',
    serviceNames: services.map((s) => s.name),
    category: services[0]?.category ?? '',
    color: services[0]?.color ?? '#888888',
    professionalName: await userName(repo, visit.professionalId),
    price: services.reduce((sum, s) => sum + (pet?.size ? s.prices[pet.size] : s.prices.M), 0),
  };
}
