/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * "Pedigree" tab of the pet record: pedigree up to the great-grandparents and the offspring; a click on a relative opens
 * their record in the same place.
 */
import { t } from '../../../../i18n/i18n';
import { ChildPresenter, untracked } from 'wdc-cube';
import { SEX_LABELS, srdLabel } from '../../../concrete/restricted/pets/pet-vocabulary';
import type { PetRecordKeys } from '../pet-record.contract';
import type { PetRecordPresenter } from '../pet-record.presenter';
import type { PetRecordTabPresenter } from '../pet-record-tab';
import { PetPedigreeTabScope, type PedigreeItem } from './pet-pedigree-tab.scope';
import { apiSession, apiUrl } from '../../../../infra/index';
import { type Pedigree, PedigreeGet, type PedigreeNode, type PetRow } from 'petshop-shared-api';

const ROLES: Record<string, () => string> = {
  father: () => t('pets.pedigree.roles.father'),
  mother: () => t('pets.pedigree.roles.mother'),
  'father.father': () => t('pets.pedigree.roles.fatherFather'),
  'father.mother': () => t('pets.pedigree.roles.fatherMother'),
  'mother.father': () => t('pets.pedigree.roles.motherFather'),
  'mother.mother': () => t('pets.pedigree.roles.motherMother'),
};

/** Role of an ancestor by the path (`father.mother.father` → "Bisavô"). */
function roleOf(path: string[]): string {
  if (path.length === 0) return '';
  const key = path.join('.');
  if (ROLES[key]) return ROLES[key]();
  return path.at(-1) === 'father' ? t('pets.pedigree.roles.greatGrandfather') : t('pets.pedigree.roles.greatGrandmother');
}

const yearOf = (birth: string | null) => (birth ? birth.slice(0, 4) : '');

/** The tree for display: up to 3 generations above; unknown ones only up to the parents. */
export function pedigreeItem(node: PedigreeNode | null, path: string[], sex: 'M' | 'F'): PedigreeItem {
  const key = ['p', ...path].join('.');
  if (!node) {
    return { key, petId: undefined, role: roleOf(path), name: t('pets.pedigree.unknown'), detail: '', sex, photoUrl: '', parents: [] };
  }
  const parents = path.length >= 3 ? [] : [pedigreeItem(node.father, [...path, 'father'], 'M'), pedigreeItem(node.mother, [...path, 'mother'], 'F')];
  return {
    key,
    petId: node.id,
    role: roleOf(path),
    name: node.name,
    detail: [node.breedName || srdLabel(), yearOf(node.birth)].filter(Boolean).join(' · '),
    sex: node.sex,
    photoUrl: apiUrl(node.photoUrl),
    // an unknown one beyond the parents is not worth a node
    parents: path.length >= 1 ? parents.filter((parent) => parent.petId !== undefined) : parents,
  };
}

/** Quantos ascendentes conhecidos. */
function countKnown(item: PedigreeItem): number {
  return item.parents.reduce((sum, parent) => sum + (parent.petId !== undefined ? 1 : 0) + countKnown(parent), 0);
}

/** "Pedigree" tab. */
export class PetPedigreeTabPresenter extends ChildPresenter<PetRecordPresenter, PetPedigreeTabScope> implements PetRecordTabPresenter<PetPedigreeTabScope> {
  private pending = 0;
  private loadedFor: number | undefined;

  constructor(owner: PetRecordPresenter) {
    // new object: outside the flip journal (see NEW_SCOPE_NOTE in modules/links.ts)
    super(
      owner,
      untracked(() => new PetPedigreeTabScope()),
    );
    const s = this.scope;
    s.onOpenPet = this.action((petId: number) => this.owner.openPet(petId));
    s.onRetry = this.action(() => this.reload());
  }

  async applyParameters(keys: PetRecordKeys, _initialization: boolean): Promise<void> {
    const petId = keys.petId;
    if (petId === undefined || petId === this.loadedFor) return;
    this.afterCommit(() => {
      const token = this.begin(petId);
      return this.deliver(
        new PedigreeGet()
          .id(petId)
          .run(apiSession())
          .then((o) => o.pedigree),
        (pedigree) => this.apply(token, pedigree),
        (caught) => this.fail(token, caught),
      );
    });
  }

  publishParameters(_keys: PetRecordKeys): void {
    // no parameter of its own
  }

  showPet(pet: PetRow): void {
    // the pedigree comes from its own request; but the root is the pet itself, which may have been changed
    // (name, breed, birth, main photo) after the load: it follows the pet
    const tree = this.scope.tree;
    if (!tree || tree.petId !== pet.id) return;
    const root = pedigreeItem({ ...pet, father: null, mother: null }, [], pet.sex);
    const same = root.name === tree.name && root.detail === tree.detail && root.sex === tree.sex && root.photoUrl === tree.photoUrl;
    // a new tree only when it changes: the view redoes the drawing on each tree
    if (!same) this.scope.tree = { ...tree, name: root.name, detail: root.detail, sex: root.sex, photoUrl: root.photoUrl };
  }

  override release(): void {
    this.pending++;
    super.release();
  }

  private begin(petId: number): number {
    this.loadedFor = petId;
    this.scope.loading = true;
    return ++this.pending;
  }

  private async reload(): Promise<void> {
    const petId = this.loadedFor ?? this.owner.scope.petId;
    if (petId === undefined) return;
    const token = this.begin(petId);
    try {
      this.apply(token, (await new PedigreeGet().id(petId).run(apiSession())).pedigree);
    } catch (caught) {
      this.fail(token, caught);
    }
  }

  private apply(token: number, pedigree: Pedigree): void {
    if (token !== this.pending) return;
    this.scope.loading = false;
    this.scope.error = undefined;
    const tree = pedigreeItem(pedigree, [], pedigree.sex);
    this.scope.tree = tree;
    this.scope.knownCount = countKnown(tree);
    this.scope.offspring = pedigree.children.map((child) => ({
      petId: child.id,
      name: child.name,
      detail: [SEX_LABELS[child.sex === 'M' ? 'M' : 'F'], yearOf(child.birth)].filter(Boolean).join(' · '),
      photoUrl: apiUrl(child.photoUrl),
    }));
  }

  private fail(token: number, caught: unknown): void {
    if (token !== this.pending) return;
    this.loadedFor = undefined;
    this.scope.loading = false;
    this.scope.error = t('pets.pedigree.loadFailed', { reason: caught instanceof Error ? caught.message : '' }).trim();
  }
}
