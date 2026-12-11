/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The pets over SQL, with their weighings and photos (child tables, in cascade); translatable coat and allergies.
 */
import { Pet, PetCriteria, PetRepository, type PetPhoto, type PetWeight } from 'petshop-backend-domain';
import { InvalidRequestException, Repository, RowCap } from 'wdc-framework-domain';
import {
  CriterionTranslator,
  deleteFrom,
  insertInto,
  JsonQueryBuilder,
  nextval,
  noCondition,
  select,
  update,
  type Condition,
  type Insert,
  type JsonChildQueryBuilder,
  type JsonQuery,
  type SortField,
} from 'wdc-framework-sql';
import { SqlRepositoryBase, type TranslatedColumns } from '../base/sql_repository_base';
import { BreedRepositoryImpl } from '../breed/breed_repository_impl';
import { CustomerRepositoryImpl } from '../customer/customer_repository_impl';
import { FileRecordRepositoryImpl } from '../file_record/file_record_repository_impl';
import { MedicalNoteRepositoryImpl } from '../medical_note/medical_note_repository_impl';
import { SpeciesRepositoryImpl } from '../species/species_repository_impl';
import { VaccineRepositoryImpl } from '../vaccine/vaccine_repository_impl';
import { EN_PET, SQ_PET, type EnPet } from './en_pet';
import { EN_PET_PHOTO, type EnPetPhoto } from './en_pet_photo';
import { EN_PET_WEIGHT, type EnPetWeight } from './en_pet_weight';
import { PetPhotoMapping } from './pet_photo_mapping';
import { PetWeightMapping } from './pet_weight_mapping';

const changed = Repository.changed;
const { isoDate, translated } = SqlRepositoryBase;
const coatOf = (t: EnPet): TranslatedColumns => [t.COAT, t.COAT_PT, t.COAT_IT];
const allergiesOf = (t: EnPet): TranslatedColumns => [t.ALLERGIES, t.ALLERGIES_PT, t.ALLERGIES_IT];

/** The owned lists as values (what `update` compares to decide whether to rewrite them). */
const weightsOf = (p: Pet) => p.weights?.map((w) => [w.date, w.grams]);
const photosOf = (p: Pet) => p.photos?.map((f) => f.file?.id);

const SIZES = ['S', 'M', 'L', 'XL'] as const;
const sizeOf = (text: string) => SIZES.find((s) => s === text) ?? null;
const sexOf = (text: string) => (text === 'M' || text === 'F' ? text : null);

export class PetRepositoryImpl extends SqlRepositoryBase<Pet, PetCriteria, number> implements PetRepository {
  static readonly QUERY: JsonQuery<Pet, EnPet> = new JsonQueryBuilder<Pet, EnPet>()
    .setAlias('p')
    .setBeanFactory(() => new Pet())
    .setTableFactory((alias) => EN_PET.as(alias))
    .setOrdering((t, criteria) => PetRepositoryImpl.orderingOf(t, criteria))
    .addI64(
      'id',
      (b) => b.id,
      (b, v) => (b.id = v),
      (t) => t.ID,
    )
    .addStr(
      'name',
      (b) => b.name,
      (b, v) => (b.name = v),
      (t) => t.NAME,
    )
    .addEnm(
      'size',
      (b) => b.size,
      (b, v) => (b.size = v),
      'M',
      sizeOf,
      (t) => t.SIZE,
    )
    .addEnm(
      'sex',
      (b) => b.sex,
      (b, v) => (b.sex = v),
      'M',
      sexOf,
      (t) => t.SEX,
    )
    .addStr(
      'coat',
      (b) => b.coat,
      (b, v) => (b.coat = v),
      (t) => translated(coatOf(t)),
    )
    .addStr(
      'birth',
      (b) => b.birth,
      (b, v) => (b.birth = v),
      (t) => isoDate(t.BIRTH),
    )
    .addBit(
      'neutered',
      (b) => b.neutered,
      (b, v) => (b.neutered = v),
      (t) => t.NEUTERED,
    )
    .addStr(
      'allergies',
      (b) => b.allergies,
      (b, v) => (b.allergies = v),
      (t) => translated(allergiesOf(t)),
    )
    .lazy((qb) => {
      qb.addBeanField(
        'customer',
        (b) => b.customer,
        (b, v) => (b.customer = v),
        CustomerRepositoryImpl.QUERY,
        (cq) => cq.where(cq.getChildTable().ID.eq(cq.getSuperTable().CUSTOMER_ID), CustomerRepositoryImpl.applyConditions(cq)),
        (key) => key.addI64('id', (t) => t.CUSTOMER_ID),
      );
      qb.addBeanField(
        'species',
        (b) => b.species,
        (b, v) => (b.species = v),
        SpeciesRepositoryImpl.QUERY,
        (cq) => cq.where(cq.getChildTable().ID.eq(cq.getSuperTable().SPECIES_ID), SpeciesRepositoryImpl.applyConditions(cq)),
        (key) => key.addStr('id', (t) => t.SPECIES_ID),
      );
      qb.addBeanField(
        'breed',
        (b) => b.breed,
        (b, v) => (b.breed = v),
        BreedRepositoryImpl.QUERY,
        (cq) => cq.where(cq.getChildTable().ID.eq(cq.getSuperTable().BREED_ID), BreedRepositoryImpl.applyConditions(cq)),
        (key) => key.addI64('id', (t) => t.BREED_ID),
      );
      qb.addBeanField(
        'mainPhoto',
        (b) => b.mainPhoto,
        (b, v) => (b.mainPhoto = v),
        FileRecordRepositoryImpl.QUERY,
        (cq) => cq.where(cq.getChildTable().ID.eq(cq.getSuperTable().MAIN_PHOTO_ID), FileRecordRepositoryImpl.applyConditions(cq)),
        (key) => key.addI64('id', (t) => t.MAIN_PHOTO_ID),
      );
      qb.addBeanField(
        'father',
        (b) => b.father,
        (b, v) => (b.father = v),
        PetRepositoryImpl.QUERY,
        (cq) => cq.where(cq.getChildTable().ID.eq(cq.getSuperTable().FATHER_ID), PetRepositoryImpl.applyConditions(cq)),
        (key) => key.addI64('id', (t) => t.FATHER_ID),
      );
      qb.addBeanField(
        'mother',
        (b) => b.mother,
        (b, v) => (b.mother = v),
        PetRepositoryImpl.QUERY,
        (cq) => cq.where(cq.getChildTable().ID.eq(cq.getSuperTable().MOTHER_ID), PetRepositoryImpl.applyConditions(cq)),
        (key) => key.addI64('id', (t) => t.MOTHER_ID),
      );
      qb.addBeanListField(
        'weights',
        (b) => b.weights,
        (b, v) => (b.weights = v),
        PetWeightMapping.QUERY,
        (cq) => cq.where(cq.getChildTable().PET_ID.eq(cq.getSuperTable().ID)),
      );
      qb.addBeanListField(
        'photos',
        (b) => b.photos,
        (b, v) => (b.photos = v),
        PetPhotoMapping.QUERY,
        (cq) => cq.where(cq.getChildTable().PET_ID.eq(cq.getSuperTable().ID)),
      );
      qb.addBeanListField(
        'vaccines',
        (b) => b.vaccines,
        (b, v) => (b.vaccines = v),
        VaccineRepositoryImpl.QUERY,
        (cq) => cq.where(cq.getChildTable().PET_ID.eq(cq.getSuperTable().ID), VaccineRepositoryImpl.applyConditions(cq)),
      );
      qb.addBeanListField(
        'medicalNotes',
        (b) => b.medicalNotes,
        (b, v) => (b.medicalNotes = v),
        MedicalNoteRepositoryImpl.QUERY,
        (cq) => cq.where(cq.getChildTable().PET_ID.eq(cq.getSuperTable().ID), MedicalNoteRepositoryImpl.applyConditions(cq)),
      );
    })
    .build();

  /** No ordering provisioned: by key. */
  static orderingOf(t: EnPet, criteria: unknown): SortField[] {
    if (criteria instanceof PetCriteria && criteria.orderBy) throw new InvalidRequestException(`pets: unknown order: ${criteria.orderBy}`);
    return [t.ID.asc()];
  }

  // :: Conditions (also for the mappings that filter a collection of pets: a customer's)

  static applyConditions(cq: JsonChildQueryBuilder<unknown, EnPet>): Condition {
    return cq.criteria instanceof PetCriteria ? PetRepositoryImpl.conditions(cq.getChildTable(), cq.criteria) : noCondition();
  }

  static conditions(t: EnPet, criteria: PetCriteria | null | undefined): Condition {
    return new ApplyConditions(t).apply(criteria);
  }

  // :: PetRepository

  newProjection(): Pet {
    return PetRepository.newProjection();
  }

  fetchById(id: number, projection?: Pet | null): Promise<Pet | null> {
    return PetRepository.fetchById(this, id, projection);
  }

  count(criteria: PetCriteria): Promise<number> {
    return this.countWhere(EN_PET, (t) => PetRepositoryImpl.conditions(t, criteria));
  }

  async fetch(criteria: PetCriteria, offset = 0, limit = 0): Promise<Pet[]> {
    const queryLimit = RowCap.queryLimit(offset, limit);
    const projection = SqlRepositoryBase.projectionFrom(criteria?.projection, () => this.newProjection());
    const rows = await this.fetchBeans(PetRepositoryImpl.QUERY, projection, (t, q) =>
      this.slice(
        t,
        q,
        (x) => x.ID,
        (x) => PetRepositoryImpl.conditions(x, criteria),
        (x) => PetRepositoryImpl.orderingOf(x, criteria),
        offset,
        queryLimit,
      ),
    );
    return RowCap.fetched(limit, rows);
  }

  async insert(pet: Pet): Promise<boolean> {
    pet.id ??= await nextval(this.executor, SQ_PET);
    const step = insertInto(EN_PET).set(EN_PET.ID, pet.id);
    if (pet.customer?.id != null) step.set(EN_PET.CUSTOMER_ID, pet.customer.id);
    if (pet.name != null) step.set(EN_PET.NAME, pet.name);
    if (pet.species?.id != null) step.set(EN_PET.SPECIES_ID, pet.species.id);
    if (pet.breed?.id != null) step.set(EN_PET.BREED_ID, pet.breed.id);
    if (pet.size != null) step.set(EN_PET.SIZE, pet.size);
    if (pet.sex != null) step.set(EN_PET.SEX, pet.sex);
    this.setTranslated(step, coatOf(EN_PET), pet.coat ?? '', true);
    if (pet.birth != null) step.set(EN_PET.BIRTH, pet.birth);
    if (pet.neutered != null) step.set(EN_PET.NEUTERED, pet.neutered);
    if (pet.mainPhoto?.id != null) step.set(EN_PET.MAIN_PHOTO_ID, pet.mainPhoto.id);
    if (pet.father?.id != null) step.set(EN_PET.FATHER_ID, pet.father.id);
    if (pet.mother?.id != null) step.set(EN_PET.MOTHER_ID, pet.mother.id);
    this.setTranslated(step, allergiesOf(EN_PET), pet.allergies ?? '', true);
    const inserted = (await this.execute(() => step)) > 0;
    if (inserted) {
      await this.insertChildren(EN_PET_WEIGHT, (t) => t.PET_ID, pet.id, pet.weights, setWeight);
      await this.insertChildren(EN_PET_PHOTO, (t) => t.PET_ID, pet.id, pet.photos, setPhoto);
    }
    return inserted;
  }

  async update(newBean: Pet, oldBean?: Pet | null, projection?: Pet | null): Promise<boolean> {
    const id = SqlRepositoryBase.requireKey(newBean?.id, 'update of Pet');
    if (projection == null) {
      projection = this.newProjection();
      oldBean ??= {};
    }
    const step = update(EN_PET).set(EN_PET.ID, id);
    let hasChanges = false;
    if (changed(newBean, oldBean, projection, (p) => p.customer?.id)) {
      step.set(EN_PET.CUSTOMER_ID, newBean.customer?.id ?? null);
      hasChanges = true;
    }
    if (changed(newBean, oldBean, projection, (p) => p.name)) {
      step.set(EN_PET.NAME, newBean.name ?? null);
      hasChanges = true;
    }
    if (changed(newBean, oldBean, projection, (p) => p.species?.id)) {
      step.set(EN_PET.SPECIES_ID, newBean.species?.id ?? null);
      hasChanges = true;
    }
    if (changed(newBean, oldBean, projection, (p) => p.breed?.id)) {
      step.set(EN_PET.BREED_ID, newBean.breed?.id ?? null);
      hasChanges = true;
    }
    if (changed(newBean, oldBean, projection, (p) => p.size)) {
      step.set(EN_PET.SIZE, newBean.size ?? null);
      hasChanges = true;
    }
    if (changed(newBean, oldBean, projection, (p) => p.sex)) {
      step.set(EN_PET.SEX, newBean.sex ?? null);
      hasChanges = true;
    }
    if (changed(newBean, oldBean, projection, (p) => p.coat)) {
      this.setTranslated(step, coatOf(EN_PET), newBean.coat ?? '', false);
      hasChanges = true;
    }
    if (changed(newBean, oldBean, projection, (p) => p.birth)) {
      step.set(EN_PET.BIRTH, newBean.birth ?? null);
      hasChanges = true;
    }
    if (changed(newBean, oldBean, projection, (p) => p.neutered)) {
      step.set(EN_PET.NEUTERED, newBean.neutered ?? null);
      hasChanges = true;
    }
    if (changed(newBean, oldBean, projection, (p) => p.mainPhoto?.id)) {
      step.set(EN_PET.MAIN_PHOTO_ID, newBean.mainPhoto?.id ?? null);
      hasChanges = true;
    }
    if (changed(newBean, oldBean, projection, (p) => p.father?.id)) {
      step.set(EN_PET.FATHER_ID, newBean.father?.id ?? null);
      hasChanges = true;
    }
    if (changed(newBean, oldBean, projection, (p) => p.mother?.id)) {
      step.set(EN_PET.MOTHER_ID, newBean.mother?.id ?? null);
      hasChanges = true;
    }
    if (changed(newBean, oldBean, projection, (p) => p.allergies)) {
      this.setTranslated(step, allergiesOf(EN_PET), newBean.allergies ?? '', false);
      hasChanges = true;
    }
    let updated = hasChanges && (await this.execute(() => step.where(EN_PET.ID.eq(id)))) > 0;
    // the owned lists: rewritten when projected and changed
    if (changed(newBean, oldBean, projection, weightsOf)) {
      await this.replaceChildren(EN_PET_WEIGHT, (t) => t.PET_ID, id, newBean.weights, setWeight);
      updated = true;
    }
    if (changed(newBean, oldBean, projection, photosOf)) {
      await this.replaceChildren(EN_PET_PHOTO, (t) => t.PET_ID, id, newBean.photos, setPhoto);
      updated = true;
    }
    return updated;
  }

  async delete(criteria: PetCriteria): Promise<number> {
    // pets go by any of their fields, but not by none: empty criteria would delete every pet
    if (!SqlRepositoryBase.hasAnyCriterion(criteria)) throw new InvalidRequestException('delete of Pet without any criterion');
    const keys = () => select(EN_PET.ID).from(EN_PET).where(PetRepositoryImpl.conditions(EN_PET, criteria));
    await this.deleteChildrenWhere(EN_PET_WEIGHT, (t) => t.PET_ID, keys);
    await this.deleteChildrenWhere(EN_PET_PHOTO, (t) => t.PET_ID, keys);
    return this.execute(() => deleteFrom(EN_PET).where(PetRepositoryImpl.conditions(EN_PET, criteria)));
  }
}

/** A weighing's columns. */
function setWeight(step: Insert, t: EnPetWeight, weight: PetWeight): void {
  step.set(t.DATE, weight.date ?? null).set(t.GRAMS, weight.grams ?? null);
}

/** A photo's columns. */
function setPhoto(step: Insert, t: EnPetPhoto, photo: PetPhoto): void {
  step.set(t.FILE_ID, photo.file?.id ?? null);
}

/** The pets' criteria → conditions over a table instance. */
class ApplyConditions {
  constructor(readonly t: EnPet) {}

  apply(criteria: PetCriteria | null | undefined): Condition {
    if (criteria == null) return noCondition();
    const t = this.t;
    return CriterionTranslator.and([
      CriterionTranslator.translate(t.ID, criteria.petId()),
      CriterionTranslator.translate(t.CUSTOMER_ID, criteria.customerId()),
      CriterionTranslator.translate(t.SPECIES_ID, criteria.speciesId()),
      CriterionTranslator.translate(t.BREED_ID, criteria.breedId()),
      CriterionTranslator.translate(t.NAME, criteria.name()),
      CriterionTranslator.translate(t.SIZE, criteria.size()),
      CriterionTranslator.translate(t.FATHER_ID, criteria.fatherId()),
      CriterionTranslator.translate(t.MOTHER_ID, criteria.motherId()),
      CriterionTranslator.anyOf(criteria.anyOf() as PetCriteria[], (group) => this.apply(group)),
    ]);
  }
}
