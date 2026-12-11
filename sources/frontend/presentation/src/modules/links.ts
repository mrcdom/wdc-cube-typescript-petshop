/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Links de navegação dos esqueletos: um rótulo e uma ação guardada que vai a outro place.
 */
import { untracked, type Application, type CubePresenter, type Scope } from 'wdc-cube';
import { LinkScope } from './root.scope';

/** Quem cria o link: um presenter (a ação é guardada por ele e o link redesenha no ciclo dele). */
type LinkOwner = Pick<CubePresenter<Application, Scope>, 'action' | 'update'>;

/*
 * NEW_SCOPE_NOTE — scopes criados fora do diário do flip (`untracked`).
 *
 * O diário do wdc-cube 1.6.0 registra TODA escrita observada durante um flip, inclusive os
 * inicializadores de um scope recém-construído (com `useDefineForClassFields: false`, eles são
 * atribuições no construtor). Se o flip falha, o diário devolve esses campos ao valor "anterior" —
 * `undefined` —, e uma view já desenhada com esse scope (o flip espera o `import()` do presenter,
 * e o Solid desenha nesse meio-tempo) lê `undefined` onde o tipo diz `string`: no navegador, isso
 * derrubou o sistema reativo do Solid (REACTIVITY_HALTED) no ensaio do UndoProbe. Construir o scope
 * fora do diário é correto (um objeto novo não tem "antes"); as escritas do `applyParameters` nele
 * continuam no diário. Proposta registrada em .claude/notes/wdc-cube-propostas.md (P1).
 */

/** Cria um link; chamar só na inicialização do presenter (ações ligadas uma vez, regra 2). */
export function linkOf(owner: LinkOwner, label: string, go: () => Promise<void>): LinkScope {
  // objeto novo: fora do diário (NEW_SCOPE_NOTE)
  return untracked(() => {
    const link = new LinkScope();
    link.label = label;
    link.onSelect = owner.action(go);
    link.update = owner.update;
    return link;
  });
}
