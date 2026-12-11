/*
 * The tour.
 */
import { TourScope } from 'petshop-frontend-presentation/tour';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { sessionOf, startPetshop } from './harness';
import { memoryStorage } from './settings.fixture';

beforeEach(() => vi.stubGlobal('localStorage', memoryStorage()));
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});
describe('tour', () => {
  it('page in the address (a shell parameter); advancing without a flip', async () => {
    const h = await startPetshop('/store/dashboard?ljc=5', { session: sessionOf('manager') });
    const tour = h.scope.dialog as TourScope;
    expect(tour.page).toBe(5);
    expect(tour.pages).toHaveLength(6);
    await tour.onPage(6);
    await h.settle();
    expect(h.history.token).toBe('/store/dashboard?ljc=6');
    expect(tour.isLast).toBe(true);
    await tour.onPage(9);
    await h.settle();
    expect(h.history.token).toBe('/store/dashboard?ljc=6');
    h.release();
  });
});
