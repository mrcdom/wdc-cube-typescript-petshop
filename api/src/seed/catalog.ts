/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Catálogo: categorias (60, em 3 níveis, com o modelo da ontologia), fornecedores (80), produtos
 * (5.000), estoque por unidade, pedidos de compra e movimentos de estoque.
 */
import type { Category, Product, PurchaseOrder, StockLevel, StockMovement, Supplier, Unit, User } from 'petshop-presentation/domain';
import { addDays, at, dayNumber } from '../util/dates';
import { normalize, randomCnpj, randomEan } from '../util/text';
import type { SeedContext } from './context';
import { BRANDS, FIRST_NAMES_F, FIRST_NAMES_M, LAST_NAMES, SUPPLIER_CORES, SUPPLIER_PREFIXES } from './names';

/** Contagens da escala média. */
export const PRODUCT_COUNT = 5000;
export const SUPPLIER_COUNT = 80;

/** As tags (códigos, como o endereço as leva) e o nome de cada uma. */
export const TAG_LABELS: Record<string, string> = {
  caes: 'Cães', gatos: 'Gatos', aves: 'Aves', roedores: 'Roedores', peixes: 'Peixes', repteis: 'Répteis',
  filhote: 'Filhote', adulto: 'Adulto', senior: 'Sênior', castrados: 'Castrados', premium: 'Premium',
  'super-premium': 'Super premium', natural: 'Natural', hipoalergenico: 'Hipoalergênico', 'grain-free': 'Grain free',
  'sem-corantes': 'Sem corantes', promocao: 'Promoção', lancamento: 'Lançamento', importado: 'Importado', eco: 'Sustentável',
};

interface Leaf {
  nouns: string[];
  variants: string[];
  sizes: string[];
  /** Preço em centavos (mín., máx.). */
  price: [number, number];
  tags: string[];
  perishable?: boolean;
  /** Peso na distribuição dos 5.000 produtos. */
  weight?: number;
}

interface Node {
  name: string;
  attributes?: string[];
  children?: Node[];
  leaf?: Leaf;
}

const FLAVORS = ['Frango', 'Carne', 'Salmão', 'Cordeiro', 'Frango e arroz', 'Peixe', 'Vegetais', 'Peru'];
const FOOD_SIZES = ['1 kg', '2,5 kg', '3 kg', '7,5 kg', '10,1 kg', '15 kg', '20 kg'];
const COLORS = ['Azul', 'Vermelho', 'Preto', 'Rosa', 'Verde', 'Amarelo', 'Laranja', 'Roxo', 'Estampado'];
const GARMENT_SIZES = ['PP', 'P', 'M', 'G', 'GG'];

const food = (nouns: string[], tags: string[], weight = 3): Leaf => ({ nouns, variants: FLAVORS, sizes: FOOD_SIZES, price: [3500, 42000], tags, perishable: true, weight });
const wet = (species: string): Leaf => ({ nouns: ['Sachê', 'Patê', 'Lata', 'Ração úmida'], variants: FLAVORS, sizes: ['85 g', '100 g', '280 g', '400 g'], price: [350, 1800], tags: [species], perishable: true, weight: 3 });
const goods = (nouns: string[], variants: string[], sizes: string[], price: [number, number], tags: string[], weight = 2, perishable = false): Leaf => ({ nouns, variants, sizes, price, tags, perishable, weight });

const TREE: Node[] = [
  { name: 'Alimentação', attributes: ['Espécie', 'Fase da vida', 'Peso líquido', 'Sabor'], children: [
    { name: 'Ração para cães', attributes: ['Porte'], children: [
      { name: 'Ração para cães filhotes', leaf: food(['Ração Filhotes', 'Ração Puppy'], ['caes', 'filhote']) },
      { name: 'Ração para cães adultos', leaf: food(['Ração Adultos', 'Ração Raças Pequenas', 'Ração Raças Grandes'], ['caes', 'adulto'], 5) },
      { name: 'Ração para cães sênior', leaf: food(['Ração Sênior 7+', 'Ração Maturidade'], ['caes', 'senior']) },
      { name: 'Ração light para cães', leaf: food(['Ração Light', 'Ração Controle de Peso'], ['caes', 'adulto']) },
      { name: 'Alimento úmido para cães', leaf: wet('caes') },
    ] },
    { name: 'Ração para gatos', children: [
      { name: 'Ração para gatos filhotes', leaf: food(['Ração Kitten', 'Ração Filhotes'], ['gatos', 'filhote']) },
      { name: 'Ração para gatos adultos', leaf: food(['Ração Adultos', 'Ração Indoor'], ['gatos', 'adulto'], 4) },
      { name: 'Ração para gatos castrados', leaf: food(['Ração Castrados', 'Ração Sterilized'], ['gatos', 'castrados']) },
      { name: 'Alimento úmido para gatos', leaf: wet('gatos') },
    ] },
    { name: 'Petiscos', children: [
      { name: 'Bifinhos', leaf: goods(['Bifinho', 'Palito', 'Tirinhas'], FLAVORS, ['60 g', '250 g', '500 g'], [690, 3990], ['caes'], 2, true) },
      { name: 'Ossos e mastigáveis', leaf: goods(['Osso Nó', 'Osso Prensado', 'Mastigável Dental', 'Casco Bovino'], ['Natural', 'Defumado', 'Menta'], ['P', 'M', 'G', 'Kit 3'], [490, 4990], ['caes'], 2, true) },
      { name: 'Petiscos para gatos', leaf: goods(['Petisco Crocante', 'Creme Lambível', 'Snack Dental'], FLAVORS, ['40 g', '60 g', '4 x 15 g'], [590, 2490], ['gatos'], 2, true) },
    ] },
    { name: 'Alimentação de outras espécies', children: [
      { name: 'Alimento para aves', leaf: goods(['Mistura de Sementes', 'Farinhada', 'Ração Extrusada', 'Bastão de Sementes'], ['Calopsita', 'Periquito', 'Canário', 'Papagaio'], ['500 g', '1 kg', '5 kg'], [890, 8990], ['aves'], 1, true) },
      { name: 'Alimento para roedores', leaf: goods(['Ração', 'Feno', 'Mix de Vegetais', 'Petisco'], ['Hamster', 'Coelho', 'Porquinho-da-índia', 'Chinchila'], ['500 g', '1,5 kg', '3 kg'], [990, 7990], ['roedores'], 1, true) },
      { name: 'Alimento para peixes', leaf: goods(['Ração em Flocos', 'Ração Granulada', 'Pastilha de Fundo'], ['Tropicais', 'Kinguio', 'Betta', 'Marinhos'], ['20 g', '50 g', '120 g'], [790, 5990], ['peixes'], 1, true) },
      { name: 'Alimento para répteis', leaf: goods(['Ração', 'Grilo Desidratado', 'Tenébrio'], ['Tartarugas', 'Lagartos', 'Jabutis'], ['50 g', '150 g', '300 g'], [1490, 6990], ['repteis'], 1, true) },
    ] },
  ] },
  { name: 'Higiene e beleza', attributes: ['Espécie', 'Volume'], children: [
    { name: 'Banho', leaf: goods(['Shampoo', 'Condicionador', 'Shampoo 2 em 1', 'Shampoo a Seco'], ['Neutro', 'Pelos Claros', 'Pelos Escuros', 'Antipulgas', 'Hipoalergênico', 'Filhotes'], ['250 ml', '500 ml', '5 L'], [1290, 12990], ['caes', 'gatos'], 3) },
    { name: 'Tapetes e areias', children: [
      { name: 'Tapetes higiênicos', leaf: goods(['Tapete Higiênico', 'Tapete Lavável'], ['Lavanda', 'Neutro', 'Carvão Ativado'], ['7 un.', '30 un.', '50 un.', '80 un.'], [1990, 15990], ['caes'], 2) },
      { name: 'Areia sanitária', leaf: goods(['Areia Higiênica', 'Granulado Sanitário', 'Sílica'], ['Grãos Finos', 'Grãos Grossos', 'Perfumada', 'Biodegradável'], ['2 kg', '4 kg', '12 kg'], [1290, 8990], ['gatos'], 2) },
    ] },
    { name: 'Cuidados', children: [
      { name: 'Escovas e pentes', leaf: goods(['Escova Rasqueadeira', 'Pente Fino', 'Luva Tira-pelos', 'Escova Dupla'], COLORS, ['P', 'M', 'G'], [1490, 8990], ['caes', 'gatos'], 1) },
      { name: 'Cortadores de unha', leaf: goods(['Cortador de Unhas', 'Lixa Elétrica', 'Alicate'], ['Inox', 'Com Trava', 'Profissional'], ['P', 'M', 'G'], [1990, 11990], ['caes', 'gatos'], 1) },
      { name: 'Higiene bucal', leaf: goods(['Creme Dental', 'Kit Escova Dental', 'Spray Bucal', 'Solução para Água'], ['Menta', 'Carne', 'Frango', 'Neutro'], ['60 g', '120 ml', 'Kit'], [990, 4990], ['caes', 'gatos'], 1) },
      { name: 'Perfumes e colônias', leaf: goods(['Colônia', 'Perfume', 'Spray Desembaraçante'], ['Talco', 'Frutas Vermelhas', 'Baunilha', 'Lavanda'], ['60 ml', '120 ml', '500 ml'], [1490, 6990], ['caes', 'gatos'], 1) },
    ] },
  ] },
  { name: 'Saúde', attributes: ['Espécie', 'Princípio ativo', 'Peso do animal'], children: [
    { name: 'Antipulgas e carrapatos', leaf: goods(['Comprimido Antipulgas', 'Pipeta', 'Coleira Antipulgas', 'Spray Antiparasitário'], ['Até 10 kg', '10 a 25 kg', '25 a 40 kg', 'Gatos'], ['1 un.', '3 un.'], [3990, 29990], ['caes', 'gatos'], 3, true) },
    { name: 'Vermífugos', leaf: goods(['Vermífugo', 'Suspensão Vermífuga', 'Pasta Vermífuga'], ['Cães', 'Gatos', 'Filhotes'], ['1 comprimido', '4 comprimidos', '20 ml'], [1490, 8990], ['caes', 'gatos'], 2, true) },
    { name: 'Suplementos', leaf: goods(['Suplemento Vitamínico', 'Ômega 3', 'Condroprotetor', 'Probiótico'], ['Pelagem', 'Articulações', 'Imunidade', 'Digestão'], ['30 cápsulas', '60 cápsulas', '120 ml'], [3990, 18990], ['caes', 'gatos'], 2, true) },
    { name: 'Medicamentos', leaf: goods(['Anti-inflamatório', 'Antibiótico', 'Pomada Cicatrizante', 'Colírio', 'Solução Otológica'], ['Veterinário', 'Uso Tópico', 'Uso Oral'], ['10 ml', '20 g', '14 comprimidos'], [1990, 15990], ['caes', 'gatos'], 2, true) },
  ] },
  { name: 'Acessórios', attributes: ['Material', 'Cor', 'Tamanho'], children: [
    { name: 'Passeio', children: [
      { name: 'Coleiras', leaf: goods(['Coleira de Nylon', 'Coleira de Couro', 'Coleira Refletiva', 'Coleira com Plaquinha'], COLORS, GARMENT_SIZES, [1990, 8990], ['caes'], 2) },
      { name: 'Guias', leaf: goods(['Guia de Nylon', 'Guia Retrátil', 'Guia Dupla', 'Guia de Corda'], COLORS, ['1,2 m', '3 m', '5 m'], [2490, 14990], ['caes'], 2) },
      { name: 'Peitorais', leaf: goods(['Peitoral Anti-puxão', 'Peitoral Acolchoado', 'Peitoral H'], COLORS, GARMENT_SIZES, [3990, 15990], ['caes', 'gatos'], 2) },
    ] },
    { name: 'Conforto', children: [
      { name: 'Camas', leaf: goods(['Cama Redonda', 'Cama Retangular', 'Almofada', 'Cama Ortopédica', 'Toca'], ['Cinza', 'Bege', 'Azul', 'Rosa', 'Estampada'], ['P', 'M', 'G', 'GG'], [5990, 39990], ['caes', 'gatos'], 2) },
      { name: 'Casinhas', leaf: goods(['Casinha Plástica', 'Casinha de Madeira', 'Casinha Iglu'], ['Azul', 'Verde', 'Natural', 'Bege'], ['nº 1', 'nº 2', 'nº 3', 'nº 4'], [8990, 59990], ['caes'], 1) },
    ] },
    { name: 'Comedouros e bebedouros', leaf: goods(['Comedouro Inox', 'Comedouro Lento', 'Bebedouro Fonte', 'Comedouro Elevado', 'Comedouro Automático'], COLORS, ['300 ml', '700 ml', '1,9 L'], [1490, 29990], ['caes', 'gatos'], 2) },
    { name: 'Transporte', leaf: goods(['Caixa de Transporte', 'Bolsa de Transporte', 'Mochila Pet', 'Cinto de Segurança'], ['Cinza', 'Azul', 'Rosa', 'Preto'], ['nº 1', 'nº 2', 'nº 3', 'nº 4'], [4990, 34990], ['caes', 'gatos'], 2) },
    { name: 'Roupas', leaf: goods(['Camiseta', 'Moletom', 'Capa de Chuva', 'Roupa Cirúrgica', 'Bandana'], COLORS, GARMENT_SIZES, [2490, 9990], ['caes', 'gatos'], 2) },
  ] },
  { name: 'Brinquedos', attributes: ['Material', 'Espécie'], children: [
    { name: 'Brinquedos para cães', children: [
      { name: 'Mordedores', leaf: goods(['Mordedor de Borracha', 'Mordedor de Corda', 'Mordedor Recheável'], COLORS, ['P', 'M', 'G'], [1290, 7990], ['caes'], 2) },
      { name: 'Bolinhas', leaf: goods(['Bolinha de Tênis', 'Bola Maciça', 'Bola com Guizo', 'Bola Interativa'], COLORS, ['Unidade', 'Kit 3'], [790, 5990], ['caes'], 2) },
      { name: 'Pelúcias', leaf: goods(['Pelúcia Osso', 'Pelúcia Patinho', 'Pelúcia Porquinho', 'Pelúcia Raposa'], ['Com Apito', 'Sem Apito'], ['P', 'M', 'G'], [1990, 6990], ['caes'], 1) },
    ] },
    { name: 'Brinquedos para gatos', children: [
      { name: 'Arranhadores', leaf: goods(['Arranhador Poste', 'Arranhador de Papelão', 'Torre para Gatos', 'Arranhador Cama'], ['Bege', 'Cinza', 'Natural'], ['P', 'M', 'G'], [2990, 49990], ['gatos'], 2) },
      { name: 'Varinhas e ratinhos', leaf: goods(['Varinha com Penas', 'Ratinho de Pelúcia', 'Bolinha de Catnip', 'Túnel'], COLORS, ['Unidade', 'Kit 3'], [690, 5990], ['gatos'], 2) },
    ] },
  ] },
  { name: 'Aquarismo e terrarismo', attributes: ['Volume', 'Voltagem'], children: [
    { name: 'Aquários', leaf: goods(['Aquário', 'Aquário Curvo', 'Beteira', 'Kit Aquário'], ['Vidro', 'Acrílico', 'Com Tampa'], ['5 L', '20 L', '60 L', '120 L'], [3990, 89990], ['peixes'], 1) },
    { name: 'Filtros e bombas', leaf: goods(['Filtro Externo', 'Filtro Interno', 'Bomba de Ar', 'Termostato'], ['110 V', '220 V', 'Bivolt'], ['até 50 L', 'até 150 L', 'até 300 L'], [2990, 39990], ['peixes'], 1) },
    { name: 'Terrários', leaf: goods(['Terrário', 'Lâmpada UVB', 'Placa Aquecedora', 'Substrato'], ['Vidro', 'Deserto', 'Tropical'], ['P', 'M', 'G'], [2990, 69990], ['repteis'], 1) },
    { name: 'Gaiolas e viveiros', leaf: goods(['Gaiola', 'Viveiro', 'Poleiro', 'Bebedouro para Aves', 'Casinha para Roedor'], ['Pintada', 'Galvanizada', 'Inox'], ['P', 'M', 'G'], [1990, 49990], ['aves', 'roedores'], 1) },
  ] },
];

/** Relações da ontologia entre categorias (pelos nomes). */
const RELATIONS: readonly (readonly [string, 'e_um' | 'compativel_com', string])[] = [
  ['Alimento úmido para cães', 'compativel_com', 'Comedouros e bebedouros'],
  ['Ração para cães filhotes', 'compativel_com', 'Vermífugos'],
  ['Areia sanitária', 'compativel_com', 'Ração para gatos adultos'],
  ['Antipulgas e carrapatos', 'compativel_com', 'Banho'],
  ['Coleiras', 'compativel_com', 'Guias'],
  ['Peitorais', 'compativel_com', 'Guias'],
  ['Filtros e bombas', 'compativel_com', 'Aquários'],
  ['Alimento para peixes', 'compativel_com', 'Aquários'],
  ['Alimento para aves', 'compativel_com', 'Gaiolas e viveiros'],
  ['Alimento para répteis', 'compativel_com', 'Terrários'],
  ['Petiscos para gatos', 'e_um', 'Petiscos'],
  ['Arranhadores', 'compativel_com', 'Varinhas e ratinhos'],
];

/** Categoria com a definição dos produtos da folha (só na geração). */
export type CategorySeed = Category & { leaf?: Leaf };

/** Gera as categorias (ids na ordem de percurso). */
export function generateCategories(): Category[] {
  const list: CategorySeed[] = [];
  const walk = (nodes: Node[], parentId: number | null) => {
    for (const node of nodes) {
      const category: CategorySeed = { id: list.length + 1, parentId, name: node.name, attributes: node.attributes ?? [], relations: [] };
      if (node.leaf) category.leaf = node.leaf;
      list.push(category);
      if (node.children) walk(node.children, category.id);
    }
  };
  walk(TREE, null);
  const byName = new Map(list.map((c) => [c.name, c]));
  for (const [from, kind, to] of RELATIONS) byName.get(from)!.relations.push({ kind, targetId: byName.get(to)!.id });
  return list;
}

/** Tira a definição de geração (só fica o registro do contrato). */
export function stripLeaf(categories: readonly CategorySeed[]): Category[] {
  return categories.map(({ leaf: _leaf, ...category }) => category);
}

/** Gera os fornecedores, cada um com 1 ou 2 categorias raiz de especialidade. */
export function generateSuppliers(ctx: SeedContext, roots: readonly number[]): { suppliers: Supplier[]; specialties: Map<number, number[]> } {
  const rng = ctx.rng('fornecedores');
  const suppliers: Supplier[] = [];
  const specialties = new Map<number, number[]>();
  const names = new Set<string>();
  for (let id = 1; id <= SUPPLIER_COUNT; id++) {
    let name: string;
    do name = `${rng.pick(SUPPLIER_PREFIXES)} ${rng.pick(SUPPLIER_CORES)} ${rng.pick(['Ltda', 'S.A.', 'Eireli', 'Ltda ME'])}`;
    while (names.has(name));
    names.add(name);
    const slug = normalize(name.split(' ')[1]!).replace(/[^a-z]/g, '');
    const contacts = Array.from({ length: rng.int(1, 3) }, () => {
      const first = rng.pick(rng.chance(0.5) ? FIRST_NAMES_F : FIRST_NAMES_M);
      return { name: `${first} ${rng.pick(LAST_NAMES)}`, phone: `${rng.pick(['11', '19', '41', '31', '21', '51'])}3${rng.digits(7)}`, email: `${normalize(first).replace(/[^a-z]/g, '')}@${slug}${id}.example` };
    });
    suppliers.push({ id, name, cnpj: randomCnpj(rng), contacts, leadDays: rng.pick([2, 3, 5, 7, 10, 15]) });
    specialties.set(id, rng.sample(roots, rng.int(1, 2)));
  }
  return { suppliers, specialties };
}

/** Gera os produtos nas categorias folha. */
export function generateProducts(ctx: SeedContext, categories: readonly CategorySeed[], specialties: Map<number, number[]>): Product[] {
  const rng = ctx.rng('produtos');
  const leaves = categories.filter((c) => c.leaf);
  const rootOf = (category: Category): number => {
    let current = category;
    while (current.parentId !== null) current = categories[current.parentId - 1]!;
    return current.id;
  };
  const suppliersByRoot = new Map<number, number[]>();
  for (const [supplierId, roots] of specialties) for (const root of roots) suppliersByRoot.set(root, [...(suppliersByRoot.get(root) ?? []), supplierId]);
  const allSuppliers = [...specialties.keys()];
  const leafWeights = leaves.map((leaf) => [leaf, leaf.leaf!.weight ?? 2] as const);
  const names = new Set<string>();
  const products: Product[] = [];
  for (let id = 1; id <= PRODUCT_COUNT; id++) {
    const category = rng.weighted(leafWeights);
    const leaf = category.leaf!;
    let name: string;
    let line: string;
    let tries = 0;
    do {
      line = `${rng.pick(leaf.nouns)} ${rng.pick(BRANDS)}`;
      name = `${line} ${rng.pick(leaf.variants)} ${rng.pick(leaf.sizes)}`;
    } while (names.has(name) && ++tries < 50);
    if (names.has(name)) name = `${name} (${id})`;
    names.add(name);
    const [min, max] = leaf.price;
    const price = Math.round((min + (max - min) * rng.next() ** 1.7) / 100) * 100 - 10;
    const tags = [...leaf.tags.filter((t) => leaf.tags.length === 1 || rng.chance(0.7))];
    if (!tags.length) tags.push(leaf.tags[0]!);
    for (const [tag, p] of [['premium', 0.18], ['super-premium', 0.06], ['natural', 0.1], ['hipoalergenico', 0.05], ['grain-free', 0.04], ['sem-corantes', 0.08], ['promocao', 0.1], ['lancamento', 0.06], ['importado', 0.07], ['eco', 0.05]] as const) {
      if (rng.chance(p)) tags.push(tag);
    }
    const suppliers = suppliersByRoot.get(rootOf(category)) ?? allSuppliers;
    products.push({
      id,
      sku: `PC-${String(id).padStart(5, '0')}`,
      ean: randomEan(rng),
      name,
      line,
      categoryId: category.id,
      tags,
      price,
      cost: Math.round((price * (0.52 + rng.next() * 0.18)) / 10) * 10,
      supplierId: rng.pick(suppliers),
      active: rng.chance(0.96),
    });
  }
  return products;
}

/** Popularidade (0 a 1) de cada produto: poucos vendem muito. */
export function popularity(ctx: SeedContext, products: readonly Product[]): Float64Array {
  const rng = ctx.rng('popularidade');
  const values = new Float64Array(products.length + 1);
  for (const product of products) values[product.id] = product.active ? rng.next() ** 4 : 0;
  return values;
}

/** Gera o estoque de cada produto em cada unidade. */
export function generateStock(ctx: SeedContext, units: readonly Unit[], products: readonly Product[], categories: readonly CategorySeed[], pop: Float64Array): StockLevel[] {
  const rng = ctx.rng('estoque');
  const levels: StockLevel[] = [];
  for (const product of products) {
    const perishable = categories[product.categoryId - 1]!.leaf?.perishable ?? false;
    for (const unit of units) {
      const minimum = Math.max(2, Math.round(3 + pop[product.id]! * 25 + rng.int(0, 4)));
      const roll = rng.next();
      const quantity = roll < 0.03 ? 0 : roll < 0.11 ? rng.int(1, minimum - 1) : Math.round(minimum * (1.1 + rng.next() * 3.5));
      levels.push({
        productId: product.id,
        unitId: unit.id,
        quantity,
        minimum,
        batch: perishable ? `${String.fromCharCode(65 + rng.int(0, 25))}${rng.digits(5)}` : '',
        expires: perishable ? addDays(ctx.anchor, rng.chance(0.04) ? rng.int(-5, 20) : rng.int(21, 540)) : null,
      });
    }
  }
  return levels;
}

/** Gera os pedidos de compra e os movimentos de estoque (entradas dos pedidos recebidos e ajustes). */
export function generateOrders(ctx: SeedContext, units: readonly Unit[], users: readonly User[], suppliers: readonly Supplier[], products: readonly Product[]): { orders: PurchaseOrder[]; movements: StockMovement[] } {
  const rng = ctx.rng('pedidos');
  const bySupplier = new Map<number, Product[]>();
  for (const p of products) if (p.active) bySupplier.set(p.supplierId, [...(bySupplier.get(p.supplierId) ?? []), p]);
  const managers = (unitId: number) => users.filter((u) => u.profile === 'gerente' && u.unitIds.includes(unitId));
  const anchorDay = dayNumber(ctx.anchor);
  const orders: PurchaseOrder[] = [];
  const movements: StockMovement[] = [];
  const drafts: Omit<PurchaseOrder, 'id'>[] = [];
  for (const supplier of suppliers) {
    const catalog = bySupplier.get(supplier.id) ?? [];
    if (!catalog.length) continue;
    const count = rng.int(2, 5);
    for (let i = 0; i < count; i++) {
      const back = rng.int(0, 180);
      const status: PurchaseOrder['status'] = back <= 1 && rng.chance(0.5) ? 'rascunho' : back < supplier.leadDays ? 'enviado' : 'recebido';
      drafts.push({
        supplierId: supplier.id,
        unitId: rng.pick(units).id,
        status,
        items: rng.sample(catalog, rng.int(3, 10)).map((p) => ({ productId: p.id, quantity: rng.pick([6, 12, 12, 24, 24, 36, 48]), cost: p.cost })),
        createdAt: at(addDays(ctx.anchor, -back), rng.int(8 * 60, 17 * 60)),
      });
    }
  }
  drafts.sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  for (const draft of drafts) {
    const order: PurchaseOrder = { id: orders.length + 1, ...draft };
    orders.push(order);
    if (order.status !== 'recebido') continue;
    const supplier = suppliers[order.supplierId - 1]!;
    const received = addDays(order.createdAt.slice(0, 10), supplier.leadDays);
    if (dayNumber(received) > anchorDay) continue;
    const who = managers(order.unitId)[0] ?? users[0]!;
    for (const item of order.items) {
      movements.push({ id: movements.length + 1, productId: item.productId, unitId: order.unitId, kind: 'entrada', quantity: item.quantity, at: at(received, rng.int(9 * 60, 16 * 60)), userId: who.id });
    }
  }
  // ajustes de inventário esparsos
  for (let i = 0; i < 300; i++) {
    const product = rng.pick(products);
    const unit = rng.pick(units);
    movements.push({ id: 0, productId: product.id, unitId: unit.id, kind: 'ajuste', quantity: rng.pick([-3, -2, -1, -1, 1, 2]), at: at(addDays(ctx.anchor, -rng.int(0, 180)), rng.int(8 * 60, 18 * 60)), userId: (managers(unit.id)[0] ?? users[0]!).id });
  }
  movements.sort((a, b) => a.at.localeCompare(b.at));
  movements.forEach((m, i) => (m.id = i + 1));
  return { orders, movements };
}
