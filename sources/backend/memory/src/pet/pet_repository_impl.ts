/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The pets in memory, with their weighings and photos (child tables, in cascade); translatable coat and allergies.
 */
import { PET_SEXES, PET_SIZES, Pet, PetCriteria, PetRepository, type PetPhoto, type PetWeight } from 'petshop-backend-domain';
import { InvalidRequestException, Repository } from 'wdc-framework-domain';
import { MemoryOrder, MemoryQueryBuilder, type MemoryQuery, type SortKey } from 'wdc-framework-memory';
import { MemoryRepositoryBase } from '../base/memory_repository_base';
import { BreedRepositoryImpl } from '../breed/breed_repository_impl';
import { CustomerRepositoryImpl } from '../customer/customer_repository_impl';
import { FileRecordRepositoryImpl } from '../file_record/file_record_repository_impl';
import { MedicalNoteRepositoryImpl } from '../medical_note/medical_note_repository_impl';
import { SpeciesRepositoryImpl } from '../species/species_repository_impl';
import type { StoredRow } from '../tables';
import { VaccineRepositoryImpl } from '../vaccine/vaccine_repository_impl';
import { PetPhotoMapping } from './pet_photo_mapping';
import { PetWeightMapping } from './pet_weight_mapping';

type PetRow = StoredRow<'pets'>;
const changed = Repository.changed;
const { translated } = MemoryRepositoryBase;

/** The owned lists as values (what `update` compares to decide whether to rewrite them). */
const weightsOf = (p: Pet) => p.weights?.map((w) => [w.date, w.grams]);
const photosOf = (p: Pet) => p.photos?.map((f) => f.file?.id);
const weightRow = (weight: PetWeight) => ({ date: weight.date ?? null, grams: weight.grams ?? null });
const photoRow = (photo: PetPhoto) => ({ fileId: photo.file?.id ?? null });

export class PetRepositoryImpl extends MemoryRepositoryBase<Pet, PetCriteria, number> implements PetRepository {
  // prettier-ignore
  static readonly QUERY: MemoryQuery<Pet, PetRow> = new MemoryQueryBuilder<Pet, PetRow>()
    .setBeanFactory(() => new Pet())
    .setTable((ctx) => ctx.ambient.db.tables.pets)
    .setOrdering((criteria) => PetRepositoryImpl.orderingOf(criteria))
    .addI64('id',        (r) => r.id)
    .addStr('name',      (r) => r.name)
    .addEnm('size',      PET_SIZES, (r) => r.size)
    .addEnm('sex',       PET_SEXES, (r) => r.sex)
    .addStr('coat',      (r, ctx) => translated(r, 'coat', ctx))
    .addDate('birth',    (r) => r.birth)
    .addBit('neutered',  (r) => r.neutered)
    .addStr('allergies', (r, ctx) => translated(r, 'allergies', ctx))
    .lazy((qb) => qb
      .addBeanField    ('customer',     CustomerRepositoryImpl.QUERY,    { parent: (r) => r.customerId, child: (r) => r.id },  CustomerRepositoryImpl.QUERY.applyConditions,   (k) => k.addI64('id', (r) => r.customerId))
      .addBeanField    ('species',      SpeciesRepositoryImpl.QUERY,     { parent: (r) => r.speciesId, child: (r) => r.id },   SpeciesRepositoryImpl.QUERY.applyConditions,    (k) => k.addStr('id', (r) => r.speciesId))
      .addBeanField    ('breed',        BreedRepositoryImpl.QUERY,       { parent: (r) => r.breedId, child: (r) => r.id },     BreedRepositoryImpl.QUERY.applyConditions,      (k) => k.addI64('id', (r) => r.breedId))
      .addBeanField    ('mainPhoto',    FileRecordRepositoryImpl.QUERY,  { parent: (r) => r.mainPhotoId, child: (r) => r.id }, FileRecordRepositoryImpl.QUERY.applyConditions, (k) => k.addI64('id', (r) => r.mainPhotoId))
      .addBeanField    ('father',       PetRepositoryImpl.QUERY,         { parent: (r) => r.fatherId, child: (r) => r.id },    PetRepositoryImpl.QUERY.applyConditions,        (k) => k.addI64('id', (r) => r.fatherId))
      .addBeanField    ('mother',       PetRepositoryImpl.QUERY,         { parent: (r) => r.motherId, child: (r) => r.id },    PetRepositoryImpl.QUERY.applyConditions,        (k) => k.addI64('id', (r) => r.motherId))
      .addBeanListField('weights',      PetWeightMapping.QUERY,          { parent: (r) => r.id, child: (r) => r['petId'] })
      .addBeanListField('photos',       PetPhotoMapping.QUERY,           { parent: (r) => r.id, child: (r) => r['petId'] })
      .addBeanListField('vaccines',     VaccineRepositoryImpl.QUERY,     { parent: (r) => r.id, child: (r) => r.petId },       VaccineRepositoryImpl.QUERY.applyConditions)
      .addBeanListField('medicalNotes', MedicalNoteRepositoryImpl.QUERY, { parent: (r) => r.id, child: (r) => r.petId },       MedicalNoteRepositoryImpl.QUERY.applyConditions))
    .lazy((qb) => PetRepositoryImpl.applyConditions(qb))
    .build();

  /** No ordering provisioned: by key. */
  static orderingOf(criteria: unknown): SortKey<PetRow>[] {
    if (criteria instanceof PetCriteria && criteria.orderBy) throw new InvalidRequestException(`pets: unknown order: ${criteria.orderBy}`);
    return [MemoryOrder.asc((r) => r.id)];
  }

  // :: Conditions (the criteria's fields over the row; a collection of pets filters with these too)

  static applyConditions(qb: MemoryQueryBuilder<Pet, PetRow>): void {
    qb.addKeyCriterion('petId', (r) => r.id)
      .addCriterion('customerId', (r) => r.customerId)
      .addCriterion('speciesId', (r) => r.speciesId)
      .addCriterion('breedId', (r) => r.breedId)
      .addCriterion('name', (r) => r.name)
      .addCriterion('size', (r) => r.size)
      .addCriterion('fatherId', (r) => r.fatherId)
      .addCriterion('motherId', (r) => r.motherId);
  }

  // :: PetRepository

  newProjection(): Pet {
    return PetRepository.newProjection();
  }

  fetchById(id: number, projection?: Pet | null): Promise<Pet | null> {
    return PetRepository.fetchById(this, id, projection);
  }

  async count(criteria: PetCriteria): Promise<number> {
    return PetRepositoryImpl.QUERY.count(criteria, { projection: criteria?.projection, ...this.options() });
  }

  async fetch(criteria: PetCriteria, offset = 0, limit = 0): Promise<Pet[]> {
    const projection = MemoryRepositoryBase.projectionFrom(criteria?.projection, () => this.newProjection());
    return PetRepositoryImpl.QUERY.fetch(criteria, projection, { offset, limit, ...this.options() });
  }

  async insert(pet: Pet): Promise<boolean> {
    const table = this.db.tables.pets;
    pet.id ??= table.nextId();
    const row: Record<string, unknown> = {
      id: pet.id,
      customerId: pet.customer?.id ?? null,
      name: pet.name ?? '',
      speciesId: pet.species?.id ?? null,
      breedId: pet.breed?.id ?? null,
      size: pet.size ?? null,
      sex: pet.sex ?? null,
      birth: pet.birth ?? null,
      neutered: pet.neutered ?? false,
      mainPhotoId: pet.mainPhoto?.id ?? null,
      fatherId: pet.father?.id ?? null,
      motherId: pet.mother?.id ?? null,
    };
    this.setTranslated(row, 'coat', pet.coat ?? '', true);
    this.setTranslated(row, 'allergies', pet.allergies ?? '', true);
    table.insert(row as unknown as PetRow);
    this.insertChildren(this.db.child('pet_weights'), 'petId', pet.id, pet.weights, weightRow);
    this.insertChildren(this.db.child('pet_photos'), 'petId', pet.id, pet.photos, photoRow);
    return true;
  }

  async update(newBean: Pet, oldBean?: Pet | null, projection?: Pet | null): Promise<boolean> {
    const id = MemoryRepositoryBase.requireKey(newBean?.id, 'update of Pet');
    if (projection == null) {
      projection = this.newProjection();
      oldBean ??= {};
    }
    if (!this.db.tables.pets.has(id)) return false;
    const changes: Record<string, unknown> = {};
    if (changed(newBean, oldBean, projection, (p) => p.customer?.id)) changes['customerId'] = newBean.customer?.id ?? null;
    if (changed(newBean, oldBean, projection, (p) => p.name)) changes['name'] = newBean.name ?? '';
    if (changed(newBean, oldBean, projection, (p) => p.species?.id)) changes['speciesId'] = newBean.species?.id ?? null;
    if (changed(newBean, oldBean, projection, (p) => p.breed?.id)) changes['breedId'] = newBean.breed?.id ?? null;
    if (changed(newBean, oldBean, projection, (p) => p.size)) changes['size'] = newBean.size ?? null;
    if (changed(newBean, oldBean, projection, (p) => p.sex)) changes['sex'] = newBean.sex ?? null;
    if (changed(newBean, oldBean, projection, (p) => p.coat)) this.setTranslated(changes, 'coat', newBean.coat ?? '', false);
    if (changed(newBean, oldBean, projection, (p) => p.birth)) changes['birth'] = newBean.birth ?? null;
    if (changed(newBean, oldBean, projection, (p) => p.neutered)) changes['neutered'] = newBean.neutered ?? false;
    if (changed(newBean, oldBean, projection, (p) => p.mainPhoto?.id)) changes['mainPhotoId'] = newBean.mainPhoto?.id ?? null;
    if (changed(newBean, oldBean, projection, (p) => p.father?.id)) changes['fatherId'] = newBean.father?.id ?? null;
    if (changed(newBean, oldBean, projection, (p) => p.mother?.id)) changes['motherId'] = newBean.mother?.id ?? null;
    if (changed(newBean, oldBean, projection, (p) => p.allergies)) this.setTranslated(changes, 'allergies', newBean.allergies ?? '', false);
    let updated = Object.keys(changes).length > 0 && this.db.tables.pets.patch(id, changes as Partial<PetRow>);
    // the owned lists: rewritten when projected and changed
    if (changed(newBean, oldBean, projection, weightsOf)) {
      this.replaceChildren(this.db.child('pet_weights'), 'petId', id, newBean.weights, weightRow);
      updated = true;
    }
    if (changed(newBean, oldBean, projection, photosOf)) {
      this.replaceChildren(this.db.child('pet_photos'), 'petId', id, newBean.photos, photoRow);
      updated = true;
    }
    return updated;
  }

  async delete(criteria: PetCriteria): Promise<number> {
    // pets go by any of their fields, but not by none: empty criteria would delete every pet
    if (!MemoryRepositoryBase.hasAnyCriterion(criteria)) throw new InvalidRequestException('delete of Pet without any criterion');
    const ids = PetRepositoryImpl.QUERY.rows(criteria, null, this.options()).map((r) => r.id);
    this.deleteChildren(this.db.child('pet_weights'), 'petId', ids);
    this.deleteChildren(this.db.child('pet_photos'), 'petId', ids);
    for (const id of ids) this.db.tables.pets.delete(id);
    return ids.length;
  }
}
