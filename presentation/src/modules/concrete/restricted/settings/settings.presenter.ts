/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Presenter de `/loja/configuracoes` (Configurações): seções como filhos dedicados (padrão 9.2), criadas na
 * primeira visita e mantidas vivas (o deck guarda cada uma); a seção ativa é parâmetro do dono. O diálogo de
 * usuário (place filho) avisa a lista depois de gravar (`refreshUsers`).
 */
import { CubePresenter, Scope, untracked, type FlipIntent } from 'wdc-cube';
import type { RootPresenter } from '../../../root.presenter';
import type { RestrictedPresenter } from '../restricted.presenter';
import { createSection, type SectionPresenter } from './section.presenter';
import { SETTINGS_SECTIONS, SettingsKeys, type SettingsSection } from './settings.key';
import { SettingsScope } from './settings.scope';

const SECTION_OPTIONS: { id: SettingsSection; label: string; note: string }[] = [
  { id: 'unidade', label: 'Dados da unidade', note: 'Nome, meta de vendas do mês e logo da unidade escolhida no topo.' },
  { id: 'horarios', label: 'Horários e feriados', note: 'Quando a unidade abre; os feriados fecham a agenda.' },
  { id: 'usuarios', label: 'Usuários e perfis', note: 'Quem entra no sistema e o que cada perfil acessa.' },
  { id: 'aparencia', label: 'Aparência', note: 'Tema claro ou escuro, densidade, fonte e idioma dos componentes. Fica guardada neste navegador.' },
  { id: 'api', label: 'API da demonstração', note: 'Latência e falhas simuladas do servidor e a volta aos dados originais.' },
];

/** Tela configurações. */
export class SettingsPresenter extends CubePresenter<RootPresenter, SettingsScope> {
  private shell: RestrictedPresenter | undefined;
  /** As seções vivas (no diário: trocado, nunca mudado no lugar; regra 18); liberadas com o dono. */
  private readonly alive = Scope.property(this.scope, new Map<SettingsSection, SectionPresenter>());
  /** Unidade da casca (no diário). */
  private readonly unit = Scope.property(this.scope, 0);

  constructor(app: RootPresenter) {
    // fora do diário: ver NEW_SCOPE_NOTE em modules/links.ts
    super(app, untracked(() => new SettingsScope()));
  }

  /** A unidade em que se trabalha. */
  get unitId(): number {
    return this.unit();
  }

  override async applyParameters(intent: FlipIntent, initialization: boolean, _last: boolean): Promise<boolean> {
    const keys = new SettingsKeys(this.app, intent);
    // em toda chamada: a casca vem do nível de cima (regra 1); o slot é usado direto das keys
    const shell = keys.owner;
    this.shell = shell;
    if (!shell || !(await shell.allowEntry('configuracoes', intent))) return false;
    keys.screen = this; // o diálogo de usuário avisa a lista depois de gravar
    if (initialization) {
      this.scope.sections = SECTION_OPTIONS;
      this.scope.onSelectSection = this.action(this.onSelectSection);
    }
    this.unit(shell.unitId);
    this.showUnitLabel();
    this.activate(keys.section);
    keys.parentSlot(this.scope);
    return true;
  }

  override publishParameters(intent: FlipIntent): void {
    const keys = new SettingsKeys(this.app, intent);
    keys.section = (SETTINGS_SECTIONS as readonly string[]).includes(this.scope.section) ? (this.scope.section as SettingsSection) : 'unidade';
  }

  /** Chamado pelo diálogo de usuário depois de gravar ou excluir. */
  refreshUsers(): void {
    this.alive().get('usuarios')?.reload();
  }

  /**
   * Chamado por quem gravou algo que a sessão mostra (os dados da unidade, o próprio usuário), de dentro
   * da ação de gravar: a casca relê a sessão (e pode viajar, se a unidade ou o perfil mudaram); aqui, o
   * nome da unidade e a lista de usuários (que mostra os nomes das unidades) acompanham.
   */
  async sessionChanged(): Promise<void> {
    await this.shell?.refreshSession();
    // o perfil novo pode não ver mais as Configurações: a casca já levou a pessoa a outra tela
    if (!this.app.lastPlace.contains(SettingsKeys.place)) return;
    this.showUnitLabel();
    this.refreshUsers();
  }

  private showUnitLabel(): void {
    const unitId = this.unit();
    this.scope.unitLabel = this.app.session?.units.find((unit) => unit.id === unitId)?.name ?? '';
  }

  protected async onSelectSection(id: string): Promise<void> {
    const section = SETTINGS_SECTIONS.find((known) => known === id);
    if (!section || section === this.scope.section) return;
    this.activate(section);
    this.updateHistory(); // mesmo place: sem flip (regra 7)
  }

  /** Cria a seção na primeira visita (todas ficam vivas) e a ativa. */
  private activate(id: SettingsSection): void {
    let section = this.alive().get(id);
    if (!section) {
      section = createSection(id, this);
      const alive = new Map(this.alive());
      alive.set(id, section);
      this.alive(alive);
      this.scope[id] = section.scope;
    }
    this.scope.section = id;
    section.activate();
  }
}
