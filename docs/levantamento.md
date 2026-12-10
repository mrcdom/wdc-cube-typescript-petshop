# Levantamento de telas e componentes

Levantamento feito navegando pela primeira versão do pet shop como gerente (`ana`) e
completado com os scopes da apresentação. Objetivo: listar **o que cada tela precisa** para ser reescrita com Solid 2
+ Kobalte e libs abertas. A organização das telas e a marca (Patas & Cia, verde-petróleo) são nossas; o desenho dos
widgets (bordas, ícones, sombras) é de outra biblioteca de componentes e **não** deve ser reproduzido — o visual dos
componentes será próprio.

As capturas ficam em `.claude/notes/levantamento/` (fora do git).

## Linguagem visual a preservar (da marca, não dos widgets)

- **Casca**: barra superior verde-petróleo com botão de recolher o menu, nome "Patas & Cia", seletor de unidade,
  botão Tour, usuário · perfil e Sair. Menu lateral claro com ícone + rótulo, item ativo preenchido em verde.
- **Cabeçalho de página**: título verde-escuro em negrito, subtítulo cinza com contagem ou contexto ("2.400 tutores",
  "Unidade São Paulo"); ações à direita, a principal como botão verde cheio ("Novo produto", "Nova campanha").
- **Cartões** brancos com título verde-escuro; seções de formulário com legenda (fieldset).
- **Cores semânticas**: verde = em dia / ativo / pago; laranja = baixo / atenção; vermelho = devedor / diferença /
  excluir; azul = informação / links.
- **Cores por tipo de serviço** (agenda, PDV, serviços): Banho azul, Tosa roxo, Banho e tosa verde-água, Estética
  rosa, Consulta laranja, Vacina vermelho, Hospedagem verde-oliva. Situações da agenda como "pílulas" coloridas
  (Agendado, Confirmado, Em atendimento, Pronto, Entregue).
- Valores em `R$ 1.234,56`, datas `dd/mm/aaaa`, tudo em pt-BR.

## Telas

| Tela | O que tem | Componentes |
| --- | --- | --- |
| **Login** `#/conta/entrar`, `/senha` | cartão central sobre fundo ilustrado, usuário/senha, "Esqueci a senha", lista de usuários da demo | TextField, Button, Link |
| **Casca** `#/loja` | barra + menu recolhível + seletor de unidade; diálogo de boas-vindas (`?ljc=`) com páginas, imagem com áreas clicáveis e paginação | AppShell, Sidebar, Select, Dialog, Pagination, ImageMap (SVG) |
| **Painel** | seletor de período, "Copiar link"; cartões reordenáveis (↑ ↓ ✕): ocupação (mostrador), meta do mês (anel de progresso), faturamento (barras + minigráfico), banner rotativo de campanhas, nuvem de tags (mais vendidos), alertas de estoque, próximos atendimentos | Card, Gauge, RingProgress, BarChart, Sparkline, Carousel, TagCloud, Select |
| **Agenda** dia/semana | navegação de datas, rádio Dia/Semana, Lembretes (n), Atualizar, Novo; minicalendário; filtros (profissional, tipo); legenda de tipos e situações; faixa de hospedagem/creche; **colunas por profissional com blocos por horário**, arrastar para reagendar (409 volta), popup e menu de contexto | Calendar, ResourceDayView/WeekView (próprio), Badge, ContextMenu, Popover, Select, RadioGroup, DnD |
| Agenda › Novo agendamento | **assistente em 5 passos** (Tutor, Pet, Serviços, Horário, Confirmação) em diálogo redimensionável, painel lateral "você está em", Voltar/Ajuda/Avançar | Wizard/Stepper, Combobox (busca remota), Dialog |
| Agenda › Atendimento | ficha do atendimento (situação, serviços) | Dialog, form |
| **Tutores** lista | busca, filtro de situação, limpar; **grade paginada no servidor** com ordenação, valores coloridos (Ativo/Devedor, saldo negativo em vermelho), por página, navegação | DataGrid (server), Pagination, Select |
| Tutor › ficha | cabeçalho com avatar de iniciais, selos (Ativo, Aceita ofertas), Voltar/Excluir; **abas** Dados (fieldsets Identificação, Endereço com CEP→cidade, Relacionamento, máscaras CPF/telefone, contador de caracteres, Indicado por = combobox), Pets, Histórico (KPIs + grade paginada) | Tabs, TextField com máscara, Textarea, Checkbox, Combobox, Avatar, Badge, ConfirmDialog |
| **Pets** lista | busca, espécie, porte em rádio, **alternar Cartões/Grade**; cartões com retrato gerado; paginação numerada com "ir para a página" | ToggleGroup, CardGrid, Pagination, RadioGroup |
| Pet › ficha (genérica, também dentro do tutor) | abas Resumo (retrato + tabela de propriedades), Dados, **Vacinas** (grade editável com lápis/lixeira, Incluir/Descartar/Salvar), **Prontuário** (editor rico com tabelas e imagens, "ver fonte", área redimensionável, dropzone de anexos, lista de anotações), **Peso** (gráfico de área + form + grade), **Genealogia** (árvore horizontal de ascendentes), **Fotos** (dropzone + galeria/seleção) | Tabs, EditableGrid, RichTextEditor, Dropzone, AreaChart, DatePicker, NumberField, PedigreeTree, ImageGallery |
| **Serviços** | abas por categoria com contagem, reajuste em %, "Aplicar aos da aba", Descartar/Gravar; **grade com edição por célula** (duplo clique), quadradinho de cor; Novo serviço (diálogo) | Tabs, EditableGrid (inline), NumberField |
| **Produtos** lista | painel esquerdo com **árvore de categorias** (contagens) e **nuvem de tags**; busca, "Filtros avançados" recolhível (faixa de preço = slider duplo, estoque); grade no servidor com ícone, estoque colorido, "Abrir"; Categorias, Importar planilha, Novo | TreeView, TagCloud, Collapsible, RangeSlider, DataGrid (server) |
| Produto › ficha | formulário, tags | form, TagInput |
| Produtos › importar | importação CSV com pré-visualização e progresso | FileInput, Grid, Progress |
| Produtos › categorias | árvore à esquerda; **editor de grafo** (arrastar de um conceito a outro relaciona, duplo clique renomeia, "Organizar em árvore", ramo/catálogo inteiro); painel "categoria em foco"; Descartar/Gravar modelo | TreeView, GraphEditor, RadioGroup |
| **Estoque** | 4 KPIs; agrupar por (select), "só com alerta"; **grade com linha de filtros por coluna, agrupamento e agregação, rodapé de totais**, ações por linha (Entrada, Ajuste, …); Novo movimento, Inventário (diálogos) | KpiCard, DataGrid (client: filtros, grupos, totais), Checkbox, Menu |
| **Fornecedores** | busca, grade no servidor com "Abrir"; ficha com dados em grade de campos e **pedido** com grade de itens | DataGrid, form em matriz, EditableGrid |
| **PDV** | busca de item (F2), porte P/M/G/GG, grade de resultados; **atalhos de serviço** (botões com ícone e cor); carrinho em grade (qtd, preço, desconto, subtotal), totais, Descartar/Receber pagamento; tutor por combobox | Combobox, RadioGroup, Grid, IconTile, Totals |
| PDV › pagamento / recibo | formas de pagamento, troco, progresso de processamento; **recibo em HTML com imprimir** | Dialog, Progress, HtmlViewer (iframe) + print |
| **Vendas** | período, vendedor, pagamento, resumo; grade com paginação numerada; Exportar CSV; **detalhe em diálogo** (itens, pagamento, Cancelar venda, Ver recibo) | Select, DataGrid, Pagination, Dialog |
| **Caixa** | dia (DatePicker); passos do dia (Abrir → Receber → Fechar) como **stepper vertical**; quadros de valores (gaveta, recebido por forma); sangrias/suprimentos em grade; últimos 30 dias em grade com diferenças coloridas; diálogos Sangria/suprimento e **Fechamento (assistente)** com moeda | Stepper, ValueList, Grid, Dialog, Wizard, CurrencyField, DatePicker |
| **Campanhas** | filtro em rádio; **cartões com banner gradiente**, situação (Enviada/Agendada/Rascunho), destinatários; editor com **editor rico de e-mail** e seleção de destinatários | CardGrid, Badge, RichTextEditor, Grid com seleção |
| **Relatórios** | seletor de período; abas: **Vendas** (linhas por unidade, pizza de formas de pagamento com legenda, barras de vendedores com alternância receita/nº), **Unidades** (mapa do Brasil por estado + tabela), **Serviços** (receita hierárquica + semanas), **Pets atendidos / Catálogo / Estoque** (TreeMap, Icicle, Sunburst sobre uma árvore), **Indicações** (grafo de força), **Comprados juntos** (grafo radial centrado num produto), grade em árvore | LineChart, PieChart, BarChart, GeoMap, TreeMap, Icicle, Sunburst, ForceGraph, RadialGraph, TreeGrid |
| **Raças** | árvore espécie → grupo → raça com contagens; **hiperárvore radial** (clicar traz ao centro); painel "raça em foco" | TreeView, RadialTree interativa |
| **Configurações** | lista de seções à esquerda (deck): Dados da unidade (moeda, logo com "Trocar logo"), Horários e feriados, Usuários e perfis (+ diálogo de usuário), Aparência, API da demo (latência, taxa de falha, restaurar dados) | ListBox/NavList, form, ImageUpload, Slider, NumberField |

## Catálogo de componentes e origem

Licenças conferidas como permissivas (MIT / Apache-2.0 / ISC). A coluna "Origem"
diz o que foi usado de fato; onde mudou em relação à proposta, a observação diz por quê.

| Componente | Origem | Observação |
| --- | --- | --- |
| Button, TextField, Textarea, Checkbox, RadioGroup, Switch, Select, Combobox, NumberField, Slider/RangeSlider, Tabs, Dialog, AlertDialog, Popover, Tooltip, Menu, ContextMenu, Toast, Pagination, Collapsible, ToggleGroup, Progress, Meter, Badge, Separator | **@kobalte/core** (MIT) + CSS próprio | camada `components/ui` com o nosso tema |
| Máscaras (CPF, CNPJ, telefone, CEP, moeda) | próprio | funções pequenas; formatação já existe em `presentation/domain` |
| Calendar / DatePicker | próprio | `MiniCalendar` (agenda, feriados) e o campo de data nativo do navegador |
| AppShell, Sidebar, PageHeader, Card, KpiCard, Fieldset, ValueList, Stepper, Wizard, Splitter | próprio | layout em CSS grid/flex |
| DataGrid (servidor e cliente: ordenação, paginação, filtros por coluna, agrupamento, agregação, totais, edição por célula, seleção, árvore) | **@tanstack/table-core** v9 (MIT) | adaptador Solid 2 próprio, como no showcase: a tabela é um valor derivado do scope e não guarda estado. `DataGrid` (servidor, `manualSorting`) e `ClientGrid` (filtrar → agrupar/somar → ordenar → expandir). A rolagem virtual é o `Virtualizer` do **@tanstack/virtual-core** (MIT); a edição por célula (`EditCell`) lê e formata o número com o **@internationalized/number** (Apache-2.0, o motor do Kobalte) no idioma dos componentes — o `NumberField` do Kobalte para Solid 2 reformata a cada tecla e não aceita decimais digitados |
| Agenda dia/semana por profissional | próprio | grade de horários em CSS grid; nada de FullCalendar (visões por recurso são pagas) |
| Arrastar e soltar (agenda, cartões do painel, dropzones) | **@atlaskit/pragmatic-drag-and-drop** (Apache-2.0) + `-auto-scroll` | agenda pelo padrão do showcase (ganchos `useDraggableVisit` / `useDropColumn` em `schedule/dnd.ts`): o arrastar nativo do navegador, que no toque começa com o toque longo; a agenda rola sozinha na borda. Cartões do painel com ↑ ↓; dropzones com o arrastar de arquivos do navegador |
| Gráficos: barras, linhas, área, pizza, mostrador, sparkline, TreeMap, Sunburst, grafo de força, grafo/árvore radial, mapa | **Apache ECharts** (Apache-2.0), import modular | mapa do Brasil com a malha de estados da API do IBGE (dados públicos, qualidade mínima, siglas no lugar dos códigos): `public/maps/br-uf.json`, 88 KB, carregado sob demanda (`loadMap`) |
| Icicle | próprio (partição + SVG) | ECharts não tem icicle; a partição é pequena e dispensou o d3-hierarchy |
| Árvore genealógica | próprio (CSS) | árvore horizontal de ascendentes na ficha do pet |
| Árvore radial das raças | **ECharts** `tree` radial | "trazer ao centro" = redesenhar a partir do nó clicado, com o caminho acima para voltar |
| Editor de grafo (categorias) | **Cytoscape.js** (MIT) + **cytoscape-edgehandles** (MIT) + **cytoscape-dagre** (MIT) | `GraphEditor` espelha as props num `Core` do Cytoscape: mover, ligar (botão "Ligar" + arrastar de uma categoria até outra, pelo edgehandles), renomear (duplo clique abre um campo nosso sobre o nó), menu de contexto (nosso, no tema), zoom e deslocamento; "Organizar em árvore" com o dagre (esquerda → direita), só pelas arestas da hierarquia. Gestos que mudam o modelo viram pedidos ao presenter. Substituiu o maxGraph (Apache-2.0) para ficar só com MIT; o peso comprimido é parecido (~160 KB) |
| Editor rico (prontuário, campanhas) | **Tiptap** (MIT; só extensões gratuitas) | substitui também o CKEditor (GPL/comercial) |
| Visualizador de recibo + impressão | `<iframe srcdoc sandbox>` + `print()` | |
| Carrossel, nuvem de tags, anel de progresso, avatar de iniciais, mapa de imagem | próprio (SVG/CSS) | pequenos |
| Ícones | **lucide** (ISC), SVG estático | componente `Icon` próprio |

## Carga sob demanda

As três bibliotecas pesadas ficam fora do pacote principal e são baixadas na primeira vez que uma tela as usa:
ECharts (`chart-impl.tsx`, ~264 KB gzip: painel, relatórios, raças, peso do pet), Tiptap (`rich-editor-impl.tsx`,
~141 KB: prontuário, campanhas) e Cytoscape.js (`graph-editor-impl.tsx`, ~163 KB: categorias). Os componentes
`Chart`, `RichEditor` e `GraphEditor` são invólucros leves com as mesmas props (`lazy` + `<Loading>` do Solid 2,
com um espaço reservado enquanto o arquivo chega). O pacote principal caiu de 784 KB para 215 KB comprimidos.

## Peças próprias trocadas por bibliotecas

- Minicalendário (agenda, feriados): `Calendar` do Kobalte, com o idioma do `I18nProvider` (que segue a Aparência).
- Icicle dos relatórios: `partition` do **d3-hierarchy** (ISC), desenhado em SVG.
- Rolagem virtual do `ClientGrid` (estoque): `@tanstack/virtual-core`.
- Célula editável: `@internationalized/number` (ver a linha da grade acima).
- A faixa de cores do mapa já era o `visualMap` do ECharts.

## Internacionalização (pt-BR, en-US, it-IT)

- **Onde:** na apresentação (`presentation/src/i18n`), porque presenters e scopes escrevem texto. As views usam o
  mesmo `t` (`petshop-frontend-presentation/i18n`) para o pouco texto fixo delas.
- **Catálogos tipados:** `pt-BR.ts` é a base; `en-US.ts` e `it-IT.ts` usam `satisfies Messages` (chave faltando ou
  sobrando não compila). Mensagens em ICU MessageFormat (plural, select), compiladas pelo `@messageformat/core` (MIT).
- **Formatos:** `I18n` formata números, moeda (sempre reais, com R$), datas e ordenação pelo `Intl` do idioma.
- **Troca:** o idioma é da Aparência; escolhido na partida (`I18n.use`), e trocá-lo recarrega a página no mesmo endereço.
  Os textos de módulo (`PROFILE_LABELS`, rótulos das seções, `APPEARANCE_LABELS`) viraram funções/getters, para não
  congelarem no idioma da importação.
- **Fica em português:** os endereços (`/loja/estoque`) e os dados da demonstração (nomes de produtos, raças).
- **API:** o `HttpClient` manda `Accept-Language`; a API (catálogo próprio em `api/src/i18n`) responde as mensagens
  de erro, o recibo e os relatórios no idioma pedido; sem cabeçalho, pt-BR. Os `code` não mudaram, exceto o novo
  `vendas_em_rascunho` (fechamento de caixa com vendas abertas), para o cliente decidir pelo código e não pelo texto.
- **Plural em pt:** no CLDR o português põe o 0 em `one`; os catálogos pt usam `=1 {…}` para manter "0 pets".
- **Idioma de quem nunca escolheu:** o do navegador (`navigator.languages`, pelo idioma principal), se for pt, en ou
  it; senão, inglês. A API, sem `Accept-Language`, responde em inglês.
- **Dados traduzíveis:** os textos de catálogo da base têm uma coluna por idioma: o campo (`name`) é o inglês, o padrão,
  e ao lado ficam `name_pt` e `name_it` (`api/src/store/localized.ts`, `TRANSLATABLE`). Cada pedido lê a base por uma
  visão no seu idioma (coluna do idioma, se preenchida; senão a padrão) e grava na coluna dele; registro novo vale
  também para a padrão; texto gerado pela API (nota de remarcação) grava as três colunas. Cobertos: espécies, raças
  (nome e grupo), pelagens, alergias, vacinas, prontuário, serviços e categorias de serviço, notas de atendimento e de
  eventos, categorias e atributos, produtos (nome e linha), etiquetas, campanhas e notas do caixa. A semente monta os
  três idiomas com o mesmo sorteio: a visão pt-BR é idêntica à semente antiga (conferido registro a registro).
- **Ficam iguais em todo idioma:** nomes de pessoas, pets, cidades e marcas, documentos (CPF/CNPJ/CEP), moeda (R$).
- **Estado:** concluído. O texto que o usuário digita fica no idioma em que foi digitado (vale para os outros
  idiomas como reserva até alguém traduzir). Traduções italianas de raças raras são aproximações.

## Ajustes na apresentação (feitos)

- **Aparência** (`settings/appearance.ts`): trocou os temas anteriores (tema das abas, modo
  da barra de rolagem) pelas preferências do nosso tema: **tema** claro / escuro / o do sistema, **densidade**
  confortável / compacta, tamanho e família da fonte, idioma dos componentes. Testes de `settings` ajustados. Aplicar
  é da plataforma: o renderer instala `AppearanceService` (`renderer-solid/src/appearance.ts`) e põe `data-theme`,
  `data-density`, fonte e idioma no documento, já na partida.
- Pequenos acertos feitos junto com as views: o carrinho do PDV reaproveita as linhas iguais (regra 16); as legendas
  dos relatórios descrevem o conteúdo, não o gesto de um widget; "próximos feriados" virou getter do scope.

## Ordem seguida (concluída)

1. **Base**: tema (tokens CSS), `components/ui` sobre o Kobalte, AppShell, PageHeader, Card, Fieldset, máscaras,
   DatePicker, Slot e diálogos.
2. **Login + casca** (menu, unidade, Tour simples).
3. **DataGrid** (servidor) → Tutores (lista + ficha), Fornecedores, Vendas (+ detalhe).
4. **Ficha do pet** (abas; Vacinas com grade editável, Peso com o 1º gráfico ECharts, Fotos com dropzone).
5. **PDV** (pagamento, recibo) e **Caixa** (stepper, assistente).
6. **Serviços** (edição por célula) e **Estoque** (filtros, grupos, totais).
7. **Produtos** (árvore, faixa de preço, importação).
8. **Agenda** (a tela mais complexa: visão por profissional, arrastar, assistente).
9. **Painel**, **Relatórios**, **Raças** (gráficos e hierarquias).
10. **Campanhas** e **Prontuário** (Tiptap), **Categorias** (editor de grafo), **Configurações**.

Todas as telas e diálogos têm view; os scopes sem registro são linhas, conceitos ou bases abstratas, desenhados por
outra view ou sem desenho próprio. Avisos conhecidos no console, todos de dentro do Kobalte e sem efeito na tela: a
leitura fora de rastreio na faixa de duas alças (`STRICT_READ_UNTRACKED`) e os `EFFECT_RELAY_TEAR` das abas, campos de
texto e selects.
