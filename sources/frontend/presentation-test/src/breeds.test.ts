/*
 * Raças: a taxonomia carregada uma vez, a raça em foco no endereço (estado + updateHistory, sem flip).
 */
import { BreedQuery, SpeciesQuery } from 'petshop-shared-api';
import { BreedsScope, type Taxonomy } from 'petshop-frontend-presentation/breeds';
import type { RestrictedScope } from 'petshop-frontend-presentation/restricted';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { mockAction, screenOf, sessionOf, startPetshop } from './harness';

afterEach(() => vi.restoreAllMocks());

const TAXONOMY: Taxonomy = {
  species: [
    { id: 'dog', name: 'Cão', breedCount: 2, petCount: 30 },
    { id: 'cat', name: 'Gato', breedCount: 1, petCount: 10 },
  ],
  breeds: [
    { id: 1, speciesId: 'dog', group: 'Companhia', name: 'Pug', petCount: 20 },
    { id: 2, speciesId: 'dog', group: 'Pastores', name: 'Collie', petCount: 10 },
    { id: 3, speciesId: 'cat', group: 'Pelo curto', name: 'Siamês', petCount: 10 },
  ],
};

/** Espécies e raças pelas duas ações; o espião de `SpeciesQuery` conta as cargas (uma por par de pedidos). */
function mockTaxonomy(species: () => Promise<Taxonomy['species']>) {
  mockAction(BreedQuery, () => ({ breeds: TAXONOMY.breeds }));
  return mockAction(SpeciesQuery, async () => ({ species: await species() }));
}

async function start(location: string) {
  const load = mockTaxonomy(async () => TAXONOMY.species);
  const h = await startPetshop(location, { session: sessionOf('manager') });
  return { h, load, screen: () => screenOf(h) as BreedsScope };
}

describe('raças', () => {
  it('link colado: a raça em foco com o resumo; a árvore espécie → grupo → raça', async () => {
    const { h, screen } = await start('/store/breeds?rca=1');
    expect(h.history.token).toBe('/store/breeds?rca=1');
    const breeds = screen();
    expect(breeds.focusName).toBe('Pug');
    expect(breeds.centerId).toBe('b:1');
    expect(breeds.facts).toContainEqual(['Na espécie', '66,7% dos pets']);
    expect(breeds.tree!.children.map((s) => s.name)).toEqual(['Cão', 'Gato']);
    expect(breeds.tree!.children[0]!.children.map((g) => `${g.name}:${g.pets}`)).toEqual(['Companhia:20', 'Pastores:10']);
    expect(breeds.summary).toBe('2 espécies, 3 raças e 40 pets cadastrados');
    h.release();
  });

  it('focar outra raça muda o endereço sem recarregar; espécie só centraliza', async () => {
    const { h, load, screen } = await start('/store/breeds');
    const breeds = screen();
    await breeds.onFocusNode('b:3');
    await h.settle();
    expect(h.history.token).toBe('/store/breeds?rca=3');
    expect(breeds.focusName).toBe('Siamês');
    await breeds.onFocusNode('s:dog');
    await h.settle();
    expect(breeds.centerId).toBe('s:dog');
    expect(h.history.token).toBe('/store/breeds?rca=3');
    h.history.navigate('/store/breeds?rca=2');
    await h.settle();
    expect(breeds.focusName).toBe('Collie');
    expect(load).toHaveBeenCalledTimes(1);
    h.release();
  });

  it('falha: a nova tentativa por uma viagem apaga o erro; depois do "Tentar de novo", a viagem não pede outra vez', async () => {
    let fail = true;
    const load = mockTaxonomy(async () => {
      if (fail) {
        fail = false;
        throw new Error('fora do ar');
      }
      return TAXONOMY.species;
    });
    const h = await startPetshop('/store/breeds', { session: sessionOf('manager') });
    const breeds = screenOf(h) as BreedsScope;
    expect(breeds.error).toBe('fora do ar');
    // trocar a unidade passa pela tela: a taxonomia que falhou é pedida de novo, e o erro some
    const shell = h.scope.body as RestrictedScope;
    await shell.onSelectUnit(2);
    await h.settle();
    expect(load).toHaveBeenCalledTimes(2);
    expect(breeds.tree).toBeDefined();
    expect(breeds.error).toBe('');

    // falha de novo, o leitor tenta de novo; a viagem seguinte não repete o pedido
    fail = true;
    await breeds.onRetry();
    await h.settle();
    expect(breeds.error).toBe('fora do ar');
    await breeds.onRetry();
    await h.settle();
    expect(breeds.error).toBe('');
    expect(load).toHaveBeenCalledTimes(4);
    await shell.onSelectUnit(1);
    await h.settle();
    expect(load).toHaveBeenCalledTimes(4);
    h.release();
  });

  it('raça que não existe fica sem foco', async () => {
    const { h, screen } = await start('/store/breeds?rca=999');
    expect(screen().focusName).toBe('');
    expect(screen().centerId).toBe('raiz');
    h.release();
  });
});
