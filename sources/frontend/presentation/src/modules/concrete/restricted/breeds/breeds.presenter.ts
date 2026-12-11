/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Presenter of `/store/breeds` (Breeds): the taxonomy (loaded once) and the focused breed, in the address. Choosing
 * a breed in the tree or in the chart changes the focus (state + `updateHistory`, no flip).
 */
import { CubePresenter, Scope, untracked, type FlipIntent } from 'wdc-cube';
import { I18n, t } from '../../../../i18n/i18n';
import type { RootPresenter } from '../../../root.presenter';
import { BreedQuery, SpeciesQuery, type BreedRow, type SpeciesRow } from 'petshop-shared-api';
import { apiSession } from '../../../../infra/index';
import { BreedsKeys } from './breeds.key';
import { BreedsScope, type TaxonNode } from './breeds.scope';

/** The whole taxonomy (the two resources together). */
export interface Taxonomy {
  species: SpeciesRow[];
  breeds: BreedRow[];
}

/** Species and breeds, in a single request for the caller (`SpeciesQuery` and `BreedQuery`). */
async function loadTaxonomy(): Promise<Taxonomy> {
  const [{ species }, { breeds }] = await Promise.all([new SpeciesQuery().run(apiSession()), new BreedQuery().run(apiSession())]);
  return { species, breeds };
}

/** Breeds screen. */
export class BreedsPresenter extends CubePresenter<RootPresenter, BreedsScope> {
  private pending = 0;
  /** The taxonomy at hand (arrives through `deliver`, outside the flip). */
  private taxonomy: Taxonomy | undefined;
  /** Requested? (in the journal: a failed flip gives it back). */
  private readonly requested = Scope.property(this.scope, false);

  constructor(app: RootPresenter) {
    // outside the journal: see NEW_SCOPE_NOTE in modules/links.ts
    super(
      app,
      untracked(() => new BreedsScope()),
    );
  }

  override async applyParameters(intent: FlipIntent, initialization: boolean, _last: boolean): Promise<boolean> {
    const keys = new BreedsKeys(this.app, intent);
    // on every call: the shell comes from the level above (rule 1); the slot is used straight from the keys
    if (!(await keys.owner?.allowEntry('breeds', intent))) return false;
    if (initialization) {
      this.scope.onFocusBreed = this.action(this.onFocusBreed);
      this.scope.onFocusNode = this.action(this.onFocusNode);
      this.scope.onRetry = this.action(async () => this.reload());
    }
    this.scope.breedId = keys.breed;
    this.showFocus();
    keys.parentSlot(this.scope);
    // the taxonomy does not change with the address: requested once (rule 17)
    if (!this.requested()) {
      this.requested(true);
      this.afterCommit(() => this.load());
    }
    return true;
  }

  override publishParameters(intent: FlipIntent): void {
    const keys = new BreedsKeys(this.app, intent);
    keys.breed = this.scope.breedId;
  }

  protected async onFocusBreed(id: number): Promise<void> {
    if (!this.taxonomy?.breeds.some((breed) => breed.id === id) || id === this.scope.breedId) return;
    this.scope.breedId = id;
    this.showFocus();
    this.updateHistory(); // same place: no flip (rule 7)
  }

  protected async onFocusNode(nodeId: string): Promise<void> {
    const breed = /^b:(\d+)$/.exec(nodeId);
    if (breed) {
      await this.onFocusBreed(Number(breed[1]));
      return;
    }
    // species or group: only the chart goes to it (it is not the screen's identity)
    if (this.findNode(nodeId)) this.scope.centerId = nodeId;
  }

  private reload(): void {
    this.scope.loading = true;
    this.scope.error = '';
    // requested again: a trip that passes through here does not ask again
    this.requested(true);
    void this.load();
  }

  private async load(): Promise<void> {
    const token = ++this.pending;
    await this.deliver(
      loadTaxonomy(),
      (taxonomy) => {
        if (token !== this.pending) return;
        this.taxonomy = taxonomy;
        this.scope.loading = false;
        // the previous failure no longer applies (the new attempt may come from a trip, without "Try again")
        this.scope.error = '';
        this.scope.tree = treeOf(taxonomy);
        const pets = taxonomy.species.reduce((sum, s) => sum + s.petCount, 0);
        const n = (value: number) => I18n.INSTANCE.number(value);
        this.scope.summary = t('breeds.summary', { species: n(taxonomy.species.length), breeds: n(taxonomy.breeds.length), pets: n(pets) });
        this.showFocus();
      },
      (caught) => {
        if (token !== this.pending) return;
        this.scope.loading = false;
        this.scope.error = caught instanceof Error ? caught.message : String(caught);
        this.requested(false);
      },
    );
  }

  /** Shows the focused breed (if the taxonomy has arrived); an id that does not exist stays only in the address. */
  private showFocus(): void {
    const taxonomy = this.taxonomy;
    const breed = taxonomy?.breeds.find((b) => b.id === this.scope.breedId);
    if (!taxonomy || !breed) {
      this.scope.focusName = '';
      this.scope.facts = [];
      this.scope.centerId = 'root';
      return;
    }
    const species = taxonomy.species.find((s) => s.id === breed.speciesId);
    const groupPets = taxonomy.breeds.filter((b) => b.speciesId === breed.speciesId && b.group === breed.group).reduce((sum, b) => sum + b.petCount, 0);
    const share = species?.petCount ? Math.round((breed.petCount / species.petCount) * 1000) / 10 : 0;
    this.scope.focusName = breed.name;
    this.scope.centerId = `b:${breed.id}`;
    this.scope.facts = [
      [t('breeds.species'), species?.name ?? breed.speciesId],
      [t('breeds.group'), breed.group],
      [t('breeds.pets'), I18n.INSTANCE.number(breed.petCount)],
      [t('breeds.inSpecies'), t('breeds.inSpeciesValue', { share: I18n.INSTANCE.number(share) })],
      [t('breeds.inGroup'), t('breeds.inGroupValue', { pets: I18n.INSTANCE.number(groupPets) })],
    ];
  }

  private findNode(id: string, node: TaxonNode | undefined = this.scope.tree): TaxonNode | undefined {
    if (!node) return undefined;
    if (node.id === id) return node;
    for (const child of node.children) {
      const found = this.findNode(id, child);
      if (found) return found;
    }
    return undefined;
  }
}

/** Builds the tree species → group → breed. */
function treeOf(taxonomy: Taxonomy): TaxonNode {
  let groupCode = 20000;
  const species = taxonomy.species.map((s, index): TaxonNode => {
    const breeds = taxonomy.breeds.filter((b) => b.speciesId === s.id);
    const groups = [...new Set(breeds.map((b) => b.group))].map((group): TaxonNode => {
      const children = breeds
        .filter((b) => b.group === group)
        .map((b): TaxonNode => ({ id: `b:${b.id}`, code: b.id, name: b.name, pets: b.petCount, kind: 'breed', children: [] }));
      return { id: `g:${s.id}:${group}`, code: groupCode++, name: group, pets: children.reduce((sum, c) => sum + c.pets, 0), kind: 'group', children };
    });
    return { id: `s:${s.id}`, code: 10000 + index, name: s.name, pets: s.petCount, kind: 'species', children: groups };
  });
  return { id: 'root', code: 0, name: t('breeds.root'), pets: species.reduce((sum, s) => sum + s.pets, 0), kind: 'species', children: species };
}
