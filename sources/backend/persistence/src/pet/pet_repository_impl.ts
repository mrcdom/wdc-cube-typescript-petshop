/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The pets over SQL, with their weighings and photos (child tables, in cascade); translatable coat and allergies.
 */
import {
  PET_SEXES,
  PET_SIZES,
  Pet,
  PetCriteria,
  PetRepository,
  type PetListRepository,
  type PetPanelCount,
  type PetPhoto,
  type PetWeight,
} from 'petshop-backend-domain';
import { InvalidRequestException, Repository } from 'wdc-persistence-domain';
import {
  and,
  CriterionTranslator,
  deleteFrom,
  exists,
  insertInto,
  JsonQueryBuilder,
  nextval,
  noCondition,
  select,
  selectOne,
  update,
  type ColumnSetter,
  type Condition,
  type JsonChildQueryBuilder,
  type JsonQuery,
  type QueryContext,
  type SortField,
} from 'wdc-persistence-sql';
import { containsFolded, foldedWords } from '../base/folded_words';
import { SqlRepositoryBase, type TranslatedColumns } from '../base/sql_repository_base';
import { BreedRepositoryImpl } from '../breed/breed_repository_impl';
import { EN_BREED } from '../breed/en_breed';
import { CustomerRepositoryImpl } from '../customer/customer_repository_impl';
import { EN_CUSTOMER } from '../customer/en_customer';
import { FileRecordRepositoryImpl } from '../file_record/file_record_repository_impl';
import { MedicalNoteRepositoryImpl } from '../medical_note/medical_note_repository_impl';
import { EN_SPECIES } from '../species/en_species';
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

export class PetRepositoryImpl extends SqlRepositoryBase<Pet, PetCriteria, number> implements PetRepository, PetListRepository {
  // prettier-ignore
  static readonly QUERY: JsonQuery<Pet, EnPet> = new JsonQueryBuilder<Pet, EnPet>()
    .setAlias('p')
    .setBeanFactory(() => new Pet())
    .setTableFactory((alias) => EN_PET.as(alias))
    .setOrdering((t, criteria, ctx) => PetRepositoryImpl.orderingOf(t, criteria, ctx))
    .addI64('id',        (t) => t.ID)
    .addStr('name',      (t) => t.NAME)
    .addEnm('size',      PET_SIZES, (t) => t.SIZE)
    .addEnm('sex',       PET_SEXES, (t) => t.SEX)
    .addStr('coat',      (t, ctx) => translated(coatOf(t), ctx))
    .addStr('birth',     (t) => isoDate(t.BIRTH))
    .addBit('neutered',  (t) => t.NEUTERED)
    .addStr('allergies', (t, ctx) => translated(allergiesOf(t), ctx))
    .lazy((qb) => qb
      .addBeanField    ('customer',     CustomerRepositoryImpl,    (cq) => cq.child.ID.eq(cq.parent.CUSTOMER_ID),   (k) => k.addI64('id', (t) => t.CUSTOMER_ID))
      .addBeanField    ('species',      SpeciesRepositoryImpl,     (cq) => cq.child.ID.eq(cq.parent.SPECIES_ID),    (k) => k.addStr('id', (t) => t.SPECIES_ID))
      .addBeanField    ('breed',        BreedRepositoryImpl,       (cq) => cq.child.ID.eq(cq.parent.BREED_ID),      (k) => k.addI64('id', (t) => t.BREED_ID))
      .addBeanField    ('mainPhoto',    FileRecordRepositoryImpl,  (cq) => cq.child.ID.eq(cq.parent.MAIN_PHOTO_ID), (k) => k.addI64('id', (t) => t.MAIN_PHOTO_ID))
      .addBeanField    ('father',       PetRepositoryImpl,         (cq) => cq.child.ID.eq(cq.parent.FATHER_ID),     (k) => k.addI64('id', (t) => t.FATHER_ID))
      .addBeanField    ('mother',       PetRepositoryImpl,         (cq) => cq.child.ID.eq(cq.parent.MOTHER_ID),     (k) => k.addI64('id', (t) => t.MOTHER_ID))
      .addBeanListField('weights',      PetWeightMapping,          (cq) => cq.child.PET_ID.eq(cq.parent.ID))
      .addBeanListField('photos',       PetPhotoMapping,           (cq) => cq.child.PET_ID.eq(cq.parent.ID))
      .addBeanListField('vaccines',     VaccineRepositoryImpl,     (cq) => cq.child.PET_ID.eq(cq.parent.ID))
      .addBeanListField('medicalNotes', MedicalNoteRepositoryImpl, (cq) => cq.child.PET_ID.eq(cq.parent.ID)))
    .build();

  /** No ordering provisioned: by key. */
  static orderingOf(t: EnPet, criteria: unknown, _ctx?: QueryContext): SortField[] {
    if (criteria instanceof PetCriteria && criteria.orderBy) throw new InvalidRequestException(`pets: unknown order: ${criteria.orderBy}`);
    return [t.ID.asc()];
  }

  // :: Conditions (also for the mappings that filter a collection of pets: a customer's)

  static applyConditions(cq: JsonChildQueryBuilder<unknown, EnPet>): Condition {
    return cq.criteria instanceof PetCriteria ? PetRepositoryImpl.conditions(cq.child, cq.criteria, cq.ctx) : noCondition();
  }

  static conditions(t: EnPet, criteria: PetCriteria | null | undefined, ctx: QueryContext): Condition {
    return new ApplyConditions(t, ctx).apply(criteria);
  }

  // :: PetRepository

  /** None: the pet list orders in the service (or over the search index). */
  orders(_orderBy: string): boolean {
    return false;
  }

  newProjection(): Pet {
    return PetRepository.newProjection();
  }

  fetchById(id: number, projection?: Pet | null): Promise<Pet | null> {
    return PetRepository.fetchById(this, id, projection);
  }

  count(criteria: PetCriteria): Promise<number> {
    return this.countWhere(PetRepositoryImpl.QUERY, (t, ctx) => PetRepositoryImpl.conditions(t, criteria, ctx), undefined, criteria?.projection);
  }

  /** One count of each case with the criteria (`CountEachRepository`; the group is the index's). */
  countEach<K extends string>(criteria: PetCriteria, cases: { readonly [P in K]: PetCriteria }): Promise<Record<K, number>> {
    // prettier-ignore
    return SqlRepositoryBase.countsOfCases(cases, (which) => this.countWhere(
      PetRepositoryImpl.QUERY,
      (t, ctx) => and(PetRepositoryImpl.conditions(t, criteria, ctx), PetRepositoryImpl.conditions(t, which, ctx)),
      undefined,
      criteria?.projection,
    ));
  }

  /** The panel's counts under one criteria (`PetListRepository.panelOf`): each one's cases counted, side by side. */
  async panelOf<N extends string>(criteria: PetCriteria, counts: { readonly [P in N]: PetPanelCount }): Promise<Record<N, Record<string, number>>> {
    const names = Object.keys(counts) as N[];
    const answers = await Promise.all(names.map((name) => this.countEach(criteria, counts[name].cases)));
    return Object.fromEntries(names.map((name, i) => [name, answers[i]!])) as Record<N, Record<string, number>>;
  }

  fetch(criteria: PetCriteria, offset = 0, limit = 0): Promise<Pet[]> {
    const projection = SqlRepositoryBase.projectionFrom(criteria?.projection, () => this.newProjection());
    return this.fetchWhere(
      PetRepositoryImpl.QUERY,
      projection,
      (t, ctx) => PetRepositoryImpl.conditions(t, criteria, ctx),
      (t, ctx) => PetRepositoryImpl.orderingOf(t, criteria, ctx),
      offset,
      limit,
    );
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
    const inserted = (await this.execute(step)) > 0;
    if (inserted) {
      await this.insertChildren(EN_PET_WEIGHT, (t) => t.PET_ID, pet.id, pet.weights, setWeight);
      await this.insertChildren(EN_PET_PHOTO, (t) => t.PET_ID, pet.id, pet.photos, setPhoto);
      await this.changed('pets', [pet.id]);
      // the customer's pet count
      if (pet.customer?.id != null) await this.changed('customers', [pet.customer.id]);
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
      // the pet count and the activity of the customer it leaves (read before) and of the one it joins
      await this.changedOf('customers', select(EN_PET.CUSTOMER_ID).from(EN_PET).where(EN_PET.ID.eq(id)));
      if (newBean.customer?.id != null) await this.changed('customers', [newBean.customer.id]);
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
    let updated = hasChanges && (await this.execute(step.where(EN_PET.ID.eq(id)))) > 0;
    // the owned lists: rewritten when projected and changed
    if (changed(newBean, oldBean, projection, weightsOf)) {
      await this.replaceChildren(EN_PET_WEIGHT, (t) => t.PET_ID, id, newBean.weights, setWeight);
      updated = true;
    }
    if (changed(newBean, oldBean, projection, photosOf)) {
      await this.replaceChildren(EN_PET_PHOTO, (t) => t.PET_ID, id, newBean.photos, setPhoto);
      updated = true;
    }
    if (updated) await this.changed('pets', [id]);
    return updated;
  }

  async delete(criteria: PetCriteria): Promise<number> {
    // pets go by any of their fields, but not by none: empty criteria would delete every pet
    if (!SqlRepositoryBase.hasAnyCriterion(criteria)) throw new InvalidRequestException('delete of Pet without any criterion');
    const keys = () =>
      select(EN_PET.ID)
        .from(EN_PET)
        .where(PetRepositoryImpl.conditions(EN_PET, criteria, this.queryContext()));
    // the keys the search side deletes, and their customers' (the pet count), read before they go
    await this.changedOf('pets', keys());
    await this.changedOf('customers', select(EN_PET.CUSTOMER_ID).from(EN_PET).where(EN_PET.ID.in(keys())));
    await this.deleteChildrenWhere(EN_PET_WEIGHT, (t) => t.PET_ID, keys());
    await this.deleteChildrenWhere(EN_PET_PHOTO, (t) => t.PET_ID, keys());
    return this.execute(deleteFrom(EN_PET).where(PetRepositoryImpl.conditions(EN_PET, criteria, this.queryContext())));
  }
}

/** A weighing's columns. */
function setWeight(step: ColumnSetter, t: EnPetWeight, weight: PetWeight): void {
  step.set(t.DATE, weight.date ?? null).set(t.GRAMS, weight.grams ?? null);
}

/** A photo's columns. */
function setPhoto(step: ColumnSetter, t: EnPetPhoto, photo: PetPhoto): void {
  step.set(t.FILE_ID, photo.file?.id ?? null);
}

/** The pets' criteria → conditions over a table instance. */
class ApplyConditions {
  constructor(
    readonly t: EnPet,
    readonly ctx: QueryContext,
  ) {}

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
      this.search(criteria),
      CriterionTranslator.anyOf(criteria.anyOf() as PetCriteria[], (group) => this.apply(group)),
    ]);
  }

  /**
   * Each word in the name, the customer's name, the breed's or the species' name (in the query's language), as folded
   * patterns (the trigram indexes of migration 5 on the pets' and the customers' names).
   */
  private search(criteria: PetCriteria): Condition | null {
    const { t, ctx } = this;
    return foldedWords(criteria.search(), (word) => {
      const c = EN_CUSTOMER.as(ctx.alias('scu'));
      const b = EN_BREED.as(ctx.alias('sbr'));
      const s = EN_SPECIES.as(ctx.alias('ssp'));
      const breedName = translated([b.NAME, b.NAME_PT, b.NAME_IT], ctx);
      const speciesName = translated([s.NAME, s.NAME_PT, s.NAME_IT], ctx);
      return [
        containsFolded(t.NAME, word),
        exists(selectOne().from(c).where(c.ID.eq(t.CUSTOMER_ID), containsFolded(c.NAME, word))),
        exists(selectOne().from(b).where(b.ID.eq(t.BREED_ID), containsFolded(breedName, word))),
        exists(selectOne().from(s).where(s.ID.eq(t.SPECIES_ID), containsFolded(speciesName, word))),
      ];
    });
  }
}
