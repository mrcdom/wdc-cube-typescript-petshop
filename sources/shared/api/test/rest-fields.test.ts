/*
 * The actions' typed fields: the constructor object (and the initializer pitfall: a class field's initializer runs after
 * the base constructor), the declared fields inherited by a subclass, the codecs (what the client sends, what
 * the server reads and the structured errors) and the common response shapes (`Reply`).
 */
import { describe, expect, it } from 'vitest';
import {
  BAD_FORM,
  BAD_JSON,
  CatalogErrors,
  codecs,
  DemoErrors,
  fieldsOf,
  FileErrors,
  ParamError,
  PetPhotoCreate,
  ProductImport,
  ProductQuery,
  ProductUpdate,
  Reply,
  RestErrors,
  SaleExport,
  SaleQuery,
  UserDelete,
  type ParamCodec,
  type RestOutcome,
  type SortTerm,
} from '../lib/index.js';

/** The `ParamError` a decode throws (or a test error, if it did not throw). */
function errorOf(decode: () => unknown): ParamError {
  try {
    decode();
  } catch (caught) {
    if (caught instanceof ParamError) return caught;
    throw caught;
  }
  throw new Error('expected ParamError');
}

/** Decodes a query parameter's texts. */
const query = <T>(codec: ParamCodec<T>, ...texts: string[]) => codec.decode(texts, 'x', 'query');

describe('the constructor object', () => {
  it('fills the fields; an initialized field keeps its initial value when absent or undefined', () => {
    const terms: SortTerm[] = [{ field: 'price', desc: true }];
    expect(new ProductQuery({ sort: terms, size: 50 })).toMatchObject({ sort: terms, size: 50 });
    // `sort = []` runs after RestAction's constructor: the object's value is not overwritten by it
    expect(new ProductQuery({ sort: terms }).sort).toBe(terms);
    expect(new ProductQuery().sort).toEqual([]);
    expect(new ProductQuery({ sort: undefined }).sort).toEqual([]);
    expect(new ProductQuery({ search: 'x' }).tags).toEqual([]);
  });

  it('a subclass with its own constructor keeps the initial values and inherits the declared fields', () => {
    class ExtendedProductQuery extends ProductQuery {
      constructor(readonly deps: { repo: string }) {
        super();
      }
    }
    const resource = new ExtendedProductQuery({ repo: 'r' });
    expect(resource.sort).toEqual([]);
    expect(resource.deps).toEqual({ repo: 'r' });
    expect(fieldsOf(ExtendedProductQuery)).toBe(fieldsOf(ProductQuery));
    expect(fieldsOf(ProductQuery).map((f) => `${f.location}:${f.name}>${f.key}`)).toEqual([
      'query:unit>unit',
      'query:category>category',
      'query:tags>tags',
      'query:price>price',
      'query:stock>stock',
      'query:active>active',
      'query:supplier>supplier',
      'query:sort>sort',
      'query:size>size',
      'query:page>page',
      'query:q>search',
      'query:name>name',
      'query:sku>sku',
    ]);
  });

  it('a base with shared fields: the subclass has the base fields and its own', () => {
    expect(fieldsOf(SaleQuery).map((f) => f.key)).toEqual([
      'unit',
      'period',
      'from',
      'to',
      'seller',
      'method',
      'status',
      'customer',
      'search',
      'sort',
      'page',
      'size',
    ]);
    expect(fieldsOf(SaleExport).map((f) => f.key)).not.toContain('page');
    expect(new SaleQuery({ unit: 1, page: 2, size: 50 }).request().path).toBe('/sales?unit=1&page=2&size=50');
  });

  it('the type: only the parameter fields, with their types', () => {
    // checked by the compiler only: never called
    const refused = [
      // @ts-expect-error not a field of the action
      () => new UserDelete({ name: 'x' }),
      // @ts-expect-error the id is a number
      () => new UserDelete({ id: '7' }),
      // @ts-expect-error a size outside the list
      () => new ProductQuery({ size: 7 }),
      // @ts-expect-error not a parameter: a method
      () => new ProductQuery({ run: undefined as never }),
    ];
    expect(refused).toHaveLength(4);
    expect(new UserDelete({ id: 7 }).request().path).toBe('/users/7');
  });
});

describe('the body and the parts', () => {
  it('the body field is the body; absent, no body', () => {
    expect(new ProductUpdate({ id: 1, fields: { price: 10 } }).request().body).toEqual({ price: 10 });
    expect(new ProductUpdate({ id: 1 }).request()).not.toHaveProperty('body');
  });

  it('the files become a multipart form, one part per file under the name; none, no body', () => {
    const photo = new Blob(['x'], { type: 'image/png' });
    const form = new PetPhotoCreate({
      id: 1,
      files: [
        { content: photo, name: 'a.png' },
        { content: photo, name: 'b.png' },
      ],
    }).request().body as FormData;
    expect(form.getAll('file').map((f) => (f as File).name)).toEqual(['a.png', 'b.png']);
    expect(new PetPhotoCreate({ id: 1 }).request()).not.toHaveProperty('body');
  });

  it('the spreadsheet: the file as a form, or the text as the body', () => {
    expect((new ProductImport({ file: { content: new Blob(['a']), name: 'p.csv' } }).request().body as FormData).get('file')).toBeInstanceOf(Blob);
    expect(new ProductImport({ csv: 'name;price' }).request().body).toBe('name;price');
  });
});

describe('codecs', () => {
  it('text: empty is not sent and counts as absent; a repeated name keeps the first', () => {
    expect([codecs.text.encode(''), codecs.text.encode('a')]).toEqual([undefined, 'a']);
    expect([query(codecs.text), query(codecs.text, ''), query(codecs.text, 'a', 'b'), query(codecs.text, '', 'b')]).toEqual([
      undefined,
      undefined,
      'a',
      undefined,
    ]);
  });

  it('id: digits; wrong in the path is 404, in the query 400 with the name', () => {
    expect(codecs.id.decode(['12'], 'id', 'path')).toBe(12);
    const inPath = errorOf(() => codecs.id.decode(['x'], 'id', 'path'));
    expect([inPath.definition, inPath.key]).toEqual([RestErrors.NotFound, 'server.notFound']);
    const inQuery = errorOf(() => codecs.id.decode(['1.5'], 'unit', 'query'));
    expect([inQuery.definition, inQuery.key, inQuery.values]).toEqual([RestErrors.BadRequest, 'request.param', { name: 'unit' }]);
    expect(errorOf(() => query(codecs.id, '1234567890')).key).toBe('request.param');
  });

  it('num: never an error (NaN when not a number or repeated)', () => {
    expect([query(codecs.num), query(codecs.num, '3'), query(codecs.num, 'x'), query(codecs.num, '1', '2'), query(codecs.num, '')]).toEqual([
      undefined,
      3,
      Number.NaN,
      Number.NaN,
      0,
    ]);
  });

  it('day, choice, page, size: the format and the message values', () => {
    expect(query(codecs.day, '2026-12-04')).toBe('2026-12-04');
    expect(errorOf(() => query(codecs.day, '2026-13-45'))).toMatchObject({ key: 'request.paramDate', values: { name: 'x' } });
    const choice = codecs.choice(['a', 'b'] as const);
    expect(query(choice, 'b')).toBe('b');
    expect(errorOf(() => query(choice, 'c'))).toMatchObject({ key: 'request.paramChoice', values: { name: 'x', allowed: 'a, b' } });
    expect(query(codecs.page, '3')).toBe(3);
    expect(errorOf(() => query(codecs.page, '-1')).key).toBe('request.page');
    const size = codecs.size([25, 50, 100] as const);
    expect(query(size, '50')).toBe(50);
    expect(errorOf(() => query(size, '7'))).toMatchObject({ key: 'request.pageSize', values: { sizes: '25, 50, 100' } });
  });

  it('flag: 1/0 on the way; yes when 1 or true; flagOn sends only the yes', () => {
    expect([codecs.flag.encode(true), codecs.flag.encode(false), codecs.flagOn.encode(false)]).toEqual(['1', '0', undefined]);
    expect([query(codecs.flag, '1'), query(codecs.flag, 'true'), query(codecs.flag, 'yes'), query(codecs.flag)]).toEqual([true, true, false, undefined]);
  });

  it('list: comma-separated, empty items dropped; an empty list is not sent unless asked', () => {
    const tags = codecs.list(codecs.asText);
    expect([tags.encode([]), tags.encode(['a', 'b']), codecs.list(codecs.asNumber, { empty: true }).encode([])]).toEqual([undefined, 'a,b', '']);
    expect([query(tags, 'a,,b'), query(tags, ','), query(tags)]).toEqual([['a', 'b'], [], undefined]);
  });

  it('sort: field:direction with the given fields; a repeated field keeps the first', () => {
    const sort = codecs.sort(['name', 'price']);
    expect(
      sort.encode([
        { field: 'price', desc: true },
        { field: 'name', desc: false },
      ]),
    ).toBe('price:desc,name:asc');
    expect(sort.encode([])).toBeUndefined();
    expect(query(sort, 'price:desc,price:asc')).toEqual([{ field: 'price', desc: true }]);
    expect(errorOf(() => query(sort, 'price'))).toMatchObject({ key: 'request.sortInvalid', values: { part: 'price' } });
    expect(errorOf(() => query(sort, 'cost:asc'))).toMatchObject({ key: 'request.sortField', values: { field: 'cost', allowed: 'name, price' } });
  });

  it('range: reais in the URL, cents in the field; malformed or inverted, the given error', () => {
    const range = codecs.range(CatalogErrors.PriceRange, 'catalog.priceRange');
    expect(range.encode({ min: 1050, max: 2000 })).toBe('10.5..20');
    expect(query(range, '10.5..20')).toEqual({ min: 1050, max: 2000 });
    expect(errorOf(() => query(range, '20..10'))).toMatchObject({ definition: CatalogErrors.PriceRange, key: 'catalog.priceRange' });
  });

  it('svgFile: the id as <id>.svg; another name, 404 demo.bad_image_name', () => {
    expect(codecs.svgFile.encode(7)).toBe('7.svg');
    expect(codecs.svgFile.decode(['7.svg'], 'file', 'path')).toBe(7);
    expect(errorOf(() => codecs.svgFile.decode(['x.png'], 'file', 'path')).definition).toBe(DemoErrors.BadImageName);
  });

  it('bodies: object, lenient, array and the raw text', () => {
    expect(codecs.object.decode({ a: 1 })).toEqual({ a: 1 });
    expect(errorOf(() => codecs.object.decode(undefined)).key).toBe('request.badJson');
    expect(errorOf(() => codecs.object.decode(BAD_JSON)).key).toBe('request.badJson');
    expect(errorOf(() => codecs.object.decode([])).key).toBe('request.notObject');
    expect([codecs.lenient.decode('x'), codecs.lenient.decode(BAD_JSON), codecs.lenient.decode({ a: 1 })]).toEqual([{}, {}, { a: 1 }]);
    expect(errorOf(() => codecs.array.decode({})).key).toBe('request.notList');
    expect([codecs.rawText.decode('a;b'), codecs.rawText.decode(new FormData()), codecs.rawText.decode(BAD_FORM)]).toEqual(['a;b', undefined, '']);
  });

  it('files: a form is required; the file parts under the name, text parts left out', () => {
    const form = new FormData();
    form.append('file', new Blob(['x'], { type: 'image/png' }), 'a.png');
    form.append('file', 'text');
    expect(codecs.files.decode(form, 'file')!.map((u) => u.name)).toEqual(['a.png']);
    expect(errorOf(() => codecs.files.decode({}, 'file')).definition).toBe(FileErrors.NotMultipart);
    expect(errorOf(() => codecs.files.decode(BAD_FORM, 'file')).key).toBe('files.multipart');
    expect([codecs.file.decode(form, 'other'), codecs.file.decode('csv', 'file')]).toEqual([undefined, undefined]);
  });
});

describe('Reply', () => {
  interface Outcome extends RestOutcome {
    page: number[];
    taskId: number;
  }
  const reply = { status: 200, headers: {}, elapsedMs: 0 };

  it('the body is one field; empty; a task; some fields in order', () => {
    expect(Reply.body<Outcome>('page').decode({ ...reply, body: [1] })).toEqual({ page: [1] });
    expect(Reply.body<Outcome>('page').encode({ status: 200, elapsedMs: 0, page: [1], taskId: 0 })).toEqual({ body: [1] });
    expect(Reply.empty<Outcome>().encode({ status: 204, elapsedMs: 0, page: [], taskId: 0 })).toEqual({});
    expect(Reply.task<Outcome>('taskId').decode({ ...reply, body: { taskId: 9 } })).toEqual({ taskId: 9 });
    expect(Reply.task<Outcome>('taskId').encode({ status: 202, elapsedMs: 0, page: [], taskId: 9 })).toEqual({ body: { taskId: 9 } });
    expect(Reply.fields<Outcome>('taskId', 'page').encode({ status: 200, elapsedMs: 0, page: [1], taskId: 2 }).body).toEqual({ taskId: 2, page: [1] });
  });

  it("the action's encode is the declared reply with the Outcome's status", () => {
    expect(new ProductQuery().encode({ status: 200, elapsedMs: 3, page: { items: [], total: 0, page: 0, size: 25 } })).toEqual({
      status: 200,
      body: { items: [], total: 0, page: 0, size: 25 },
    });
    expect(new UserDelete().encode({ status: 204, elapsedMs: 0 })).toEqual({ status: 204 });
  });
});
