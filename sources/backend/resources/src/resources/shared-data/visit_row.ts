/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Linha de atendimento.
 */
import type { Visit, VisitRow } from 'petshop-shared-api';
import type { PetshopData } from 'petshop-backend-domain';
import { userName } from './user_name';

/** Linha de atendimento. */
export async function visitRow(data: PetshopData, visit: Visit): Promise<VisitRow> {
  const pet = await data.pets.fetchById(visit.petId);
  const customer = pet ? await data.customers.fetchById(pet.customerId) : null;
  const services = (await Promise.all(visit.serviceIds.map((id) => data.services.fetchById(id)))).filter((s) => s !== null);
  return {
    ...visit,
    petName: pet?.name ?? '(excluído)',
    speciesId: pet?.speciesId ?? '',
    customerId: customer?.id ?? 0,
    customerName: customer?.name ?? '',
    serviceNames: services.map((s) => s.name),
    category: services[0]?.category ?? '',
    color: services[0]?.color ?? '#888888',
    professionalName: await userName(data, visit.professionalId),
    price: services.reduce((sum, s) => sum + (pet ? s.prices[pet.size] : s.prices.M), 0),
  };
}
