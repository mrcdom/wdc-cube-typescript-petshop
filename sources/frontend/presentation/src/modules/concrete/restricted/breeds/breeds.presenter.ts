/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Presenter de `/store/breeds` (Raças): a taxonomia (carregada uma vez) e a raça em foco, no endereço. Escolher
 * uma raça na árvore ou no gráfico muda o foco (estado + `updateHistory`, sem flip).
 */
import { CubePresenter, Scope, untracked, type FlipIntent } from 'wdc-cube';
import { I18n, t } from '../../../../i18n/i18n';
import type { RootPresenter } from '../../../root.presenter';
import { BreedQuery, SpeciesQuery, type BreedRow, type SpeciesRow } from 'petshop-shared-api';
import { apiSession } from '../../../../infra/index';
import { BreedsKeys } from './breeds.key';
import { BreedsScope, type TaxonNode } from './breeds.scope';

/** A taxonomia inteira (os dois recursos juntos). */
export interface Taxonomy {
  species: SpeciesRow[];
  breeds: BreedRow[];
}

/** Espécies e raças, num pedido só para quem chama (`SpeciesQuery` e `BreedQuery`). */
async function loadTaxonomy(): Promise<Taxonomy> {
  const [{ species }, { breeds }] = await Promise.all([new SpeciesQuery().run(apiSession()), new BreedQuery().run(apiSession())]);
  return { species, breeds };
}

/** Tela raças. */
export class BreedsPresenter extends CubePresenter<RootPresenter, BreedsScope> {
  private pending = 0;
  /** A taxonomia em mãos (chega por `deliver`, fora do flip). */
  private taxonomy: Taxonomy | undefined;
  /** Pedida? (no diário: um flip que falha a devolve). */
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
    // a taxonomia não muda com o endereço: pedida uma vez (regra 17)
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
    // espécie ou grupo: só o gráfico vai até ele (não é identidade da tela)
    if (this.findNode(nodeId)) this.scope.centerId = nodeId;
  }

  private reload(): void {
    this.scope.loading = true;
    this.scope.error = '';
    // pedida de novo: uma viagem que passe por aqui não pede outra vez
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
        // a falha anterior não vale mais (a nova tentativa pode vir de uma viagem, sem o "Tentar de novo")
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

  /** Mostra a raça em foco (se a taxonomia já chegou); um id que não existe fica só no endereço. */
  private showFocus(): void {
    const taxonomy = this.taxonomy;
    const breed = taxonomy?.breeds.find((b) => b.id === this.scope.breedId);
    if (!taxonomy || !breed) {
      this.scope.focusName = '';
      this.scope.facts = [];
      this.scope.centerId = 'raiz';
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

/** Monta a árvore espécie → grupo → raça. */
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
  return { id: 'raiz', code: 0, name: t('breeds.root'), pets: species.reduce((sum, s) => sum + s.pets, 0), kind: 'species', children: species };
}
