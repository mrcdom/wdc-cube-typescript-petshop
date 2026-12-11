/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The contract of the functions the owner presenter hands to a component (child presenter).
 */

/**
 * A function of the owner presenter that the component calls INSIDE one of its own actions (`this.action`). The guard is
 * the component's: an exception here goes to the component's `unexpected`, which passes it on to the owner, and the
 * visual handling is that of any action.
 *
 * That is why the owner passes a plain function, without its own `this.action`: an action cannot await another one
 * after an `await` (wdc-cube's action queue would lock up). And the component never calls it outside
 * one of its actions — `presentation-test/src/component-guards.test.ts` checks each component.
 */
export type OwnerHandler<A extends unknown[] = []> = (...args: A) => Promise<void>;
