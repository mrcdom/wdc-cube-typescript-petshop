/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Tour (Boas-vindas): diálogo da casca sobre a tela atual. É filho dedicado da casca (padrão 9.1), sem
 * place: abrir ou fechar não troca de face, e a tela de trás continua viva e desenhada. A página aberta é
 * parâmetro da casca (`RestrictedKeys.tour`).
 */
import { ChildPresenter, NOOP_VOID, untracked, type ScopeSlot } from 'wdc-cube';
import type { RestrictedPresenter } from '../restricted.presenter';
import { TOUR_PAGE_COUNT, TourScope, type TourPage } from './tour.scope';

/** As páginas do tour. */
const PAGES: readonly TourPage[] = [
  {
    icon: '🐾',
    title: 'Tudo da loja num lugar só',
    color: '#0f766e',
    paragraphs: [
      'Agenda de banho, tosa e consultas, cadastro de tutores e pets, PDV, caixa, estoque e relatórios — para as quatro unidades da rede.',
      'Escolha a unidade no topo; o menu ao lado mostra só o que o seu perfil acessa.',
    ],
  },
  {
    icon: '📅',
    title: 'Agenda do dia',
    color: '#3b6ea8',
    paragraphs: ['Veja o dia ou a semana por profissional, arraste um atendimento para outro horário e acompanhe a situação de cada pet.'],
  },
  {
    icon: '🐶',
    title: 'Tutores e pets',
    color: '#e0a43a',
    paragraphs: ['A ficha do pet reúne vacinas, prontuário, pesagens, fotos e genealogia. A do tutor, os pets e o histórico de compras.'],
  },
  {
    icon: '🛒',
    title: 'PDV e caixa',
    color: '#b8494a',
    paragraphs: ['Venda produtos e serviços realizados, receba em dinheiro, Pix, cartão ou fiado, e feche o caixa conferindo a contagem.'],
  },
  {
    icon: '📊',
    title: 'Painel e relatórios',
    color: '#7a5cb0',
    paragraphs: [
      'Monte o seu painel com os cartões que quiser e compartilhe o link: ele abre igual para quem receber.',
      'Os relatórios mostram vendas, serviços, estoque e indicações em gráficos interativos.',
    ],
  },
  {
    icon: '⚙️',
    title: 'Do seu jeito',
    color: '#5f9e57',
    paragraphs: [
      'Em Configurações › Aparência, escolha o tema (claro ou escuro), a densidade, a fonte e o idioma dos componentes.',
      'Na API da demonstração, simule lentidão e falhas do servidor, ou volte aos dados originais.',
    ],
  },
];

/** Diálogo boas-vindas. */
export class TourPresenter extends ChildPresenter<RestrictedPresenter, TourScope> {
  /** Campo: o dono o entrega em show() (o tour não tem keys próprias) e o release() o usa para tirar o diálogo. */
  private dialogSlot: ScopeSlot = NOOP_VOID;

  /** @param owner - A casca: fecha o tour (`closeTour`), o libera e atualiza o endereço. */
  constructor(owner: RestrictedPresenter) {
    // objeto novo: fora do diário (NEW_SCOPE_NOTE em modules/links.ts)
    super(
      owner,
      untracked(() => {
        const scope = new TourScope();
        scope.pages = PAGES;
        return scope;
      }),
    );
    untracked(() => {
      this.scope.onPage = this.action(this.onPage);
      this.scope.onClose = this.action(async () => this.owner.closeTour());
    });
  }

  /** Mostra a página no diálogo; o slot vem da casca a cada viagem (regra 1). */
  show(page: number, dialogSlot: ScopeSlot): void {
    this.dialogSlot = dialogSlot;
    this.scope.page = Math.min(Math.max(page, 1), TOUR_PAGE_COUNT);
    this.dialogSlot(this.scope);
  }

  override release(): void {
    // regra 12, mas só se o slot ainda é dele: um diálogo de tela pode tê-lo ocupado depois
    if (this.owner.app.scope.dialog === this.scope) this.dialogSlot(undefined);
    super.release();
  }

  protected async onPage(page: number): Promise<void> {
    if (!Number.isInteger(page) || page < 1 || page > TOUR_PAGE_COUNT || page === this.scope.page) return;
    this.scope.page = page;
    this.updateHistory(); // mesma face: sem flip (regra 7)
  }
}
