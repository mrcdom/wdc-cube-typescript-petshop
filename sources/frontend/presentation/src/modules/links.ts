/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Navigation links of the skeletons: a label and a guarded action that goes to another place.
 */
import { untracked, type Application, type CubePresenter, type Scope } from 'wdc-cube';
import { LinkScope } from './root.scope';

/** Who creates the link: a presenter (the action is guarded by it and the link redraws in its cycle). */
type LinkOwner = Pick<CubePresenter<Application, Scope>, 'action' | 'update'>;

/*
 * NEW_SCOPE_NOTE — scopes created outside the flip journal (`untracked`).
 *
 * The journal of wdc-cube 1.6.0 records EVERY observed write during a flip, including the
 * initializers of a freshly built scope (with `useDefineForClassFields: false`, they are
 * assignments in the constructor). If the flip fails, the journal returns those fields to the "previous" value —
 * `undefined` —, and a view already drawn with that scope (the flip waits for the presenter's `import()`,
 * and Solid draws in the meantime) reads `undefined` where the type says `string`: in the browser, this
 * brought down Solid's reactive system (REACTIVITY_HALTED) in the UndoProbe rehearsal. Building the scope
 * outside the journal is correct (a new object has no "before"); the writes of `applyParameters` to it
 * remain in the journal. Proposal recorded in .claude/notes/wdc-cube-propostas.md (P1).
 */

/** Creates a link; call only in the presenter's initialization (actions bound once, rule 2). */
export function linkOf(owner: LinkOwner, label: string, go: () => Promise<void>): LinkScope {
  // new object: outside the journal (NEW_SCOPE_NOTE)
  return untracked(() => {
    const link = new LinkScope();
    link.label = label;
    link.onSelect = owner.action(go);
    link.update = owner.update;
    return link;
  });
}
