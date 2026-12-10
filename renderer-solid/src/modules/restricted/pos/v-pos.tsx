/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * PDV: busca de item (F2), porte, atalhos de serviço, carrinho com quantidade e desconto editáveis, totais;
 * os diálogos de pagamento (com a janela de autorização) e de recibo (com impressão).
 */
import { createSignal, For, onCleanup, Show, type Element } from 'solid-js';
import type { ViewFactory, ViewProps } from 'wdc-cube-solid';
import { PosPaymentScope, PosReceiptScope, PosScope, type SearchHit } from 'petshop-presentation/pos';
import { Slot } from '../../../components/slot';
import { Button, Card, DataGrid, DialogFrame, Icon, PageHeader, RadioGroup, Select, TextField, type GridColumn } from '../../../components/ui';
import './pos.css';

type CartLine = PosScope['lines'][number];

/** Espera da digitação antes de buscar (gesto da view, não regra de negócio). */
const SEARCH_DELAY_MS = 250;

/** Campo numérico curto da grade: devolve o número quando o caixa sai do campo ou tecla Enter. */
function CellNumber(props: { value: number; min: number; step: number; label: string; onCommit: (value: number) => void }): Element {
  const commit = (input: HTMLInputElement) => {
    const value = Number(input.value.replace(',', '.'));
    if (!Number.isFinite(value) || value < props.min) {
      input.value = String(props.value);
      return;
    }
    if (value !== props.value) props.onCommit(value);
  };
  return (
    <input
      class="input pos-cell-input"
      type="number"
      inputmode="decimal"
      min={props.min}
      step={props.step}
      aria-label={props.label}
      value={props.value}
      onChange={(event) => commit(event.currentTarget)}
      onKeyDown={(event) => event.key === 'Enter' && commit(event.currentTarget)}
    />
  );
}

/** Tela do PDV. */
export function PosView(props: ViewProps<PosScope>): Element {
  const s = props.scope;
  const [confirmDiscard, setConfirmDiscard] = createSignal(false);
  let searchBox: HTMLDivElement | undefined;
  let timer: ReturnType<typeof setTimeout> | undefined;

  const focusSearch = () => searchBox?.querySelector('input')?.focus();
  const onKey = (event: KeyboardEvent) => {
    if (event.key === 'F2') {
      event.preventDefault();
      focusSearch();
    }
  };
  window.addEventListener('keydown', onKey);
  onCleanup(() => {
    window.removeEventListener('keydown', onKey);
    clearTimeout(timer);
  });

  const onType = (text: string) => {
    s.onSyncSearch(text);
    clearTimeout(timer);
    timer = setTimeout(() => void s.onSearch(text), SEARCH_DELAY_MS);
  };

  const cartColumns: GridColumn<CartLine>[] = [
    { id: 'name', header: 'Item', width: 'minmax(180px, 3fr)', cell: (l) => <span>{l.name}</span> },
    { id: 'kind', header: 'Tipo', width: '90px', cell: (l) => l.kindLabel },
    {
      id: 'qty',
      header: 'Qtd.',
      align: 'right',
      width: '86px',
      cell: (l) => <CellNumber value={l.quantity} min={1} step={1} label={`Quantidade de ${l.name}`} onCommit={(q) => void s.onEditLine(l.key, q, l.discountReais)} />,
    },
    { id: 'price', header: 'Preço', align: 'right', width: '100px', cell: (l) => l.priceLabel },
    {
      id: 'discount',
      header: 'Desconto (R$)',
      align: 'right',
      width: '110px',
      cell: (l) => <CellNumber value={l.discountReais} min={0} step={0.01} label={`Desconto de ${l.name}`} onCommit={(d) => void s.onEditLine(l.key, l.quantity, d)} />,
    },
    { id: 'subtotal', header: 'Subtotal', align: 'right', width: '110px', cell: (l) => <strong>{l.subtotalLabel}</strong> },
    {
      id: 'remove',
      header: '',
      align: 'center',
      width: '48px',
      cell: (l) => (
        <button type="button" class="icon-btn" aria-label={`Tirar ${l.name}`} disabled={s.busy} onClick={() => void s.onRemoveLine(l.key)}>
          <Icon name="trash" size={16} />
        </button>
      ),
    },
  ];

  return (
    <div class="pos">
      <PageHeader title={s.title} subtitle={s.saleLabel} />
      <Show when={s.notice}>
        <p class="notice" role="status">
          {s.notice}
        </p>
      </Show>
      <Show when={s.error}>
        <p class="form-error" role="alert">
          {s.error}{' '}
          <Button size="sm" onClick={() => void s.onRetry()}>
            Tentar de novo
          </Button>
        </p>
      </Show>

      <div class="pos-layout">
        <div class="pos-left stack">
          <Card title="Itens">
            <div class="stack">
              <div class="row pos-search-row">
                <div ref={(el) => (searchBox = el)} class="pos-search">
                  <TextField
                    type="search"
                    label="Buscar produto ou serviço (F2)"
                    placeholder="Nome, SKU…"
                    value={s.search}
                    onInput={onType}
                    onEnter={() => void s.onAddFirst()}
                    autofocus
                  />
                </div>
                <RadioGroup
                  label="Porte"
                  options={s.sizeOptions.map((size, index) => ({ value: String(index), label: size }))}
                  value={String(s.sizeIndex)}
                  onChange={(value) => void s.onSelectSize(Number(value))}
                />
              </div>
              <Show when={s.search.trim()}>
                <ul class="pos-results" aria-busy={s.searching ? 'true' : 'false'}>
                  <Show when={!s.searching && s.results.length === 0}>
                    <li class="muted pos-results-none">Nada encontrado.</li>
                  </Show>
                  <For each={s.results}>{(hit) => <HitRow hit={hit} disabled={s.busy} onAdd={() => void s.onAddHit(hit.key)} />}</For>
                </ul>
              </Show>
            </div>
          </Card>

          <Card title="Atalhos de serviço">
            <div class="pos-shortcuts">
              <For each={s.shortcuts}>
                {(shortcut) => (
                  <button
                    type="button"
                    class="pos-shortcut"
                    style={{ '--svc': shortcut.color }}
                    disabled={s.busy}
                    onClick={() => void s.onAddShortcut(shortcut.refId)}
                  >
                    <Icon name="paw" size={18} />
                    <span class="pos-shortcut-name">{shortcut.name}</span>
                    <span class="pos-shortcut-price">{shortcut.priceLabel}</span>
                  </button>
                )}
              </For>
            </div>
          </Card>
        </div>

        <Card class="pos-cart" title="Carrinho" actions={<span class="muted">{s.itemCountLabel}</span>}>
          <div class="stack pos-cart-body">
            <div class="pos-customer">
              <Slot scope={s.customerPicker} />
            </div>
            <DataGrid class="pos-cart-grid" ariaLabel="Carrinho" rowKey={(line) => line.key} columns={cartColumns} rows={s.lines} loading={s.loading || s.busy} empty="Busque um item ou use um atalho." />
            <dl class="pos-totals">
              <dt>Bruto</dt>
              <dd>{s.grossLabel}</dd>
              <dt>Descontos</dt>
              <dd class={s.discounts ? 'pos-discount' : undefined}>{s.discountsLabel}</dd>
              <dt class="pos-total">Total</dt>
              <dd class="pos-total">{s.totalLabel}</dd>
            </dl>
            <div class="form-actions">
              <Button variant="danger" disabled={!s.sale || s.busy} onClick={() => setConfirmDiscard(true)}>
                Descartar
              </Button>
              <Button variant="primary" disabled={!s.canCheckout} onClick={() => void s.onCheckout()}>
                Receber pagamento
              </Button>
            </div>
          </div>
        </Card>
      </div>

      <Show when={confirmDiscard()}>
        <DialogFrame
          title="Descartar a venda?"
          size="sm"
          role="alertdialog"
          onClose={() => setConfirmDiscard(false)}
          footer={
            <>
              <Button onClick={() => setConfirmDiscard(false)}>Manter</Button>
              <Button
                variant="danger"
                onClick={() => {
                  setConfirmDiscard(false);
                  void s.onDiscard();
                }}
              >
                Descartar
              </Button>
            </>
          }
        >
          <p>Os itens do carrinho serão perdidos.</p>
        </DialogFrame>
      </Show>
    </div>
  );
}

function HitRow(props: { hit: SearchHit; disabled: boolean; onAdd: () => void }): Element {
  return (
    <li class={['pos-hit', !props.hit.available && 'pos-hit-off']}>
      <div class="pos-hit-text">
        <strong>{props.hit.name}</strong>
        <span class="muted">{props.hit.detail}</span>
      </div>
      <Show when={props.hit.stockLabel}>
        <span class={['pos-hit-stock', !props.hit.available && 'pos-hit-out']}>{props.hit.stockLabel}</span>
      </Show>
      <span class="pos-hit-price">{props.hit.priceLabel}</span>
      <Button size="sm" disabled={props.disabled || !props.hit.available} onClick={props.onAdd}>
        Pôr
      </Button>
    </li>
  );
}

/** Pagamento (diálogo). Durante a autorização, a janela de progresso toma o lugar do formulário. */
export function PosPaymentView(props: ViewProps<PosPaymentScope>): Element {
  const s = props.scope;
  const methodOptions = () => s.methodOptions.map((label, index) => ({ value: String(index), label }));
  return (
    <Show
      when={!s.authorizing}
      fallback={
        <div class="stack pos-auth" role="status" aria-live="polite">
          <strong>{s.authMessage}</strong>
          <progress class="progress" max={1} value={s.progress} />
          <span class="muted">{s.authStatus}</span>
        </div>
      }
    >
      <div class="stack">
        <Show when={s.error}>
          <p class="form-error" role="alert">
            {s.error}
          </p>
        </Show>
        <div class="row">
          <span class="muted">{s.loading ? 'Carregando…' : s.summary}</span>
          <div class="spacer" />
          <strong class="pos-pay-total">{s.totalLabel}</strong>
        </div>
        <RadioGroup class="pos-methods" label="Forma" options={methodOptions()} value={String(s.methodIndex)} onChange={(value) => void s.onSelectMethod(Number(value))} disabled={s.loading} />
        <Show when={s.method === 'credito'}>
          <Select
            label="Parcelas"
            options={s.installmentOptions.map((label, index) => ({ value: String(index + 1), label }))}
            value={String(s.installments)}
            onChange={(value) => void s.onSelectInstallments(Number(value))}
          />
        </Show>
        <Show when={s.method === 'dinheiro'}>
          <TextField label="Valor recebido (R$)" value={s.receivedText} onInput={s.onSyncReceived} placeholder="0,00" description={s.changeLabel} autofocus onEnter={() => s.canConfirm && void s.onConfirm()} />
        </Show>
        <Show when={s.blocker}>
          <p class="muted">{s.blocker}</p>
        </Show>
        <div class="form-actions">
          <Button onClick={() => void s.onClose()}>Voltar ao carrinho</Button>
          <Button variant="primary" disabled={!s.canConfirm} onClick={() => void s.onConfirm()}>
            Confirmar pagamento
          </Button>
        </div>
      </div>
    </Show>
  );
}

/** Recibo (diálogo), com impressão. */
export function PosReceiptView(props: ViewProps<PosReceiptScope>): Element {
  const s = props.scope;
  let frame: HTMLIFrameElement | undefined;
  return (
    <div class="stack">
      <Show when={s.error}>
        <p class="form-error" role="alert">
          {s.error}{' '}
          <Button size="sm" onClick={() => void s.onRetry()}>
            Tentar de novo
          </Button>
        </p>
      </Show>
      <Show when={s.html} fallback={<p class="muted">{s.loading ? 'Gerando o recibo…' : ''}</p>}>
        {/* sandbox sem scripts: o recibo é HTML gerado pela API, só para ler e imprimir */}
        <iframe ref={(el) => (frame = el)} class="receipt-frame" title="Recibo" sandbox="allow-modals allow-same-origin" srcdoc={s.html} />
      </Show>
      <div class="form-actions">
        <Button disabled={!s.html} onClick={() => frame?.contentWindow?.print()}>
          Imprimir
        </Button>
        <Button variant="primary" onClick={() => void s.onClose()}>
          Nova venda
        </Button>
      </div>
    </div>
  );
}

/** Registra as views do PDV. */
export function registerViews(rv: typeof ViewFactory.register): void {
  rv(PosScope, PosView);
  rv(PosPaymentScope, PosPaymentView);
  rv(PosReceiptScope, PosReceiptView);
}
