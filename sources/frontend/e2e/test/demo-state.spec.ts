/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `GET /api/_demo/state`: the browser's search side is Orama, built in the background at each start of the API, and
 * once ready it holds every product, owner and pet of the database.
 */
import { expect, test } from './support/fixtures';

test('the search side is Orama, and ready after the background build', async ({ app }) => {
  await app.signIn();
  const first = await app.demoState();
  expect(first.search?.engine).toBe('orama');
  expect(['building', 'ready']).toContain(first.search?.state);

  const search = await app.searchReady();
  expect(search.engine).toBe('orama');
  const { counts } = await app.demoState();
  const documents = Object.fromEntries(search.indexes.map((index) => [index.index, index.documents]));
  expect(documents).toEqual({ products: counts['products'], customers: counts['customers'], pets: counts['pets'] });
});
