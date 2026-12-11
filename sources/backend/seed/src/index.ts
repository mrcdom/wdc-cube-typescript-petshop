/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The demo data: the whole database generated deterministically from the seed and the anchor date (same anchor, same
 * data), and the demo vocabulary the fake services share with it (the CEP directory, the coat colors and breed groups
 * of the pet drawings, the brands of the product drawings).
 */

// :: Generation
export { generate } from './generate';
export { SEED, SEED_VERSION } from './context';
export { UNITS } from './units';
export { USERS } from './users';

// :: Demo vocabulary (also for the fake services: CEP lookup and drawings)
export { cepInfo, type CepInfo } from './cep';
export { BRANDS } from './names';
export { COAT_COLORS, groupInPortuguese } from './taxonomy';
