/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The pets in memory, with their weighings and photos (child tables, in cascade); translatable coat and allergies.
 */
import { Pet, PetCriteria, PetRepository, type PetPhoto, type PetWeight } from 'petshop-backend-domain';
import { InvalidRequestException, Repository } from 'wdc-framework-domain';
import { MemoryOrder, MemoryQueryBuilder, type MemoryQuery, type SortKey } from 'wdc-framework-memory';
import { MemoryRepositoryBase } from '../base/memory_repository_base';
import { MemoryScope } from '../base/memory_scope';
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
  static readonly QUERY: MemoryQuery<Pet, PetRow> = new MemoryQueryBuilder<Pet, PetRow>()
    .setBeanFactory(() => new Pet())
    .setTable(MemoryScope.source((db) => db.tables.pets))
    .setOrdering((criteria) => PetRepositoryImpl.orderingOf(criteria))
    .addI64(
      'id',
      (b) => b.id,
      (b, v) => (b.id = v),
      (r) => r.id,
    )
    .addStr(
      'name',
      (b) => b.name,
      (b, v) => (b.name = v),
      (r) => r.name,
    )
    .addEnm(
      'size',
      (b) => b.size,
      (b, v) => (b.size = v),
      (r) => r.size,
      'M',
    )
    .addEnm(
      'sex',
      (b) => b.sex,
      (b, v) => (b.sex = v),
      (r) => r.sex,
      'M',
    )
    .addStr(
      'coat',
      (b) => b.coat,
      (b, v) => (b.coat = v),
      (r) => translated(r, 'coat'),
    )
    .addDate(
      'birth',
      (b) => b.birth,
      (b, v) => (b.birth = v),
      (r) => r.birth,
    )
    .addBit(
      'neutered',
      (b) => b.neutered,
      (b, v) => (b.neutered = v),
      (r) => r.neutered,
    )
    .addStr(
      'allergies',
      (b) => b.allergies,
      (b, v) => (b.allergies = v),
      (r) => translated(r, 'allergies'),
    )
    .lazy((qb) => {
      qb.addBeanField(
        'customer',
        (b) => b.customer,
        (b, v) => (b.customer = v),
        CustomerRepositoryImpl.QUERY,
        { parent: (r) => r.customerId, child: (r) => r.id },
        (key) => key.addI64('id', (r) => r.customerId),
      );
      qb.addBeanField(
        'species',
        (b) => b.species,
        (b, v) => (b.species = v),
        SpeciesRepositoryImpl.QUERY,
        { parent: (r) => r.speciesId, child: (r) => r.id },
        (key) => key.addStr('id', (r) => r.speciesId),
      );
      qb.addBeanField(
        'breed',
        (b) => b.breed,
        (b, v) => (b.breed = v),
        BreedRepositoryImpl.QUERY,
        { parent: (r) => r.breedId, child: (r) => r.id },
        (key) => key.addI64('id', (r) => r.breedId),
      );
      qb.addBeanField(
        'mainPhoto',
        (b) => b.mainPhoto,
        (b, v) => (b.mainPhoto = v),
        FileRecordRepositoryImpl.QUERY,
        { parent: (r) => r.mainPhotoId, child: (r) => r.id },
        (key) => key.addI64('id', (r) => r.mainPhotoId),
      );
      qb.addBeanField(
        'father',
        (b) => b.father,
        (b, v) => (b.father = v),
        PetRepositoryImpl.QUERY,
        { parent: (r) => r.fatherId, child: (r) => r.id },
        (key) => key.addI64('id', (r) => r.fatherId),
      );
      qb.addBeanField(
        'mother',
        (b) => b.mother,
        (b, v) => (b.mother = v),
        PetRepositoryImpl.QUERY,
        { parent: (r) => r.motherId, child: (r) => r.id },
        (key) => key.addI64('id', (r) => r.motherId),
      );
      qb.addBeanListField(
        'weights',
        (b) => b.weights,
        (b, v) => (b.weights = v),
        PetWeightMapping.QUERY,
        { parent: (r) => r.id, child: (r) => r['petId'] },
      );
      qb.addBeanListField(
        'photos',
        (b) => b.photos,
        (b, v) => (b.photos = v),
        PetPhotoMapping.QUERY,
        { parent: (r) => r.id, child: (r) => r['petId'] },
      );
      qb.addBeanListField(
        'vaccines',
        (b) => b.vaccines,
        (b, v) => (b.vaccines = v),
        VaccineRepositoryImpl.QUERY,
        { parent: (r) => r.id, child: (r) => r.petId },
      );
      qb.addBeanListField(
        'medicalNotes',
        (b) => b.medicalNotes,
        (b, v) => (b.medicalNotes = v),
        MedicalNoteRepositoryImpl.QUERY,
        { parent: (r) => r.id, child: (r) => r.petId },
      );
    })
    .lazy((qb) => PetRepositoryImpl.applyConditions(qb))
    .build();

  /** No ordering provisioned: by key. */
  static orderingOf(criteria: unknown): SortKey<PetRow>[] {
    if (criteria instanceof PetCriteria && criteria.orderBy) throw new InvalidRequestException(`pets: unknown order: ${criteria.orderBy}`);
    return [MemoryOrder.asc((r) => r.id)];
  }

  // :: Conditions (the criteria's fields over the row; a collection of pets filters with these too)

  static applyConditions(qb: MemoryQueryBuilder<Pet, PetRow>): void {
    qb.addCriterion('petId', (r) => r.id)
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
    return this.inScope(() => PetRepositoryImpl.QUERY.count(criteria));
  }

  async fetch(criteria: PetCriteria, offset = 0, limit = 0): Promise<Pet[]> {
    const projection = MemoryRepositoryBase.projectionFrom(criteria?.projection, () => this.newProjection());
    return this.inScope(() => PetRepositoryImpl.QUERY.fetch(criteria, projection, offset, limit));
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
    const ids = this.inScope(() => PetRepositoryImpl.QUERY.rows(criteria).map((r) => r.id));
    this.deleteChildren(this.db.child('pet_weights'), 'petId', ids);
    this.deleteChildren(this.db.child('pet_photos'), 'petId', ids);
    for (const id of ids) this.db.tables.pets.delete(id);
    return ids.length;
  }
}
