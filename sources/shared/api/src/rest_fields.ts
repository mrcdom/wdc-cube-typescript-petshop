/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The parameters of an action are typed fields of its class, declared with a decorator that says how each one travels:
 *
 *   // prettier-ignore
 *   @path('id', id)                 id!: number;
 *   @query('q', text)               search?: string;
 *   @query('sort', sort(FIELDS))    sort: SortTerm[] = [];
 *   @body(object)                   fields!: ProductUpdate.Fields;
 *   @part('file', files)            files: Upload[] = [];
 *
 * The decorators (standard, TS 5) record each field on the class's metadata (`fieldsOf`), which a subclass
 * inherits: the client builds the request from the fields (`RestAction.request`) and the server fills the same fields
 * of a new action from the request (the worker's router and Nest), which its implementation reads.
 *
 * The constructor's object (`new ProductQuery({ search: 'food', size: 50 })`) is applied by the fields themselves: a
 * class field's initializer runs after the base constructor, so an `Object.assign` there would be overwritten by
 * `sort = []`. Each decorator returns an initializer that takes the object's value (kept by the base constructor in
 * `INITS`) in place of the declared initial value.
 */
import type { BodyCodec, ParamCodec, PartCodec } from './rest_codec';

// the decorators' metadata (`context.metadata`) only exists where `Symbol.metadata` does: Node 22 and the
// browsers do not have it yet
(Symbol as { metadata?: symbol }).metadata ??= Symbol.for('Symbol.metadata');

/** A declared field: the property, where it travels, its name there and its codec. */
export type FieldSpec =
  | { readonly key: string; readonly location: 'path'; readonly name: string; readonly codec: ParamCodec<unknown> }
  | { readonly key: string; readonly location: 'query'; readonly name: string; readonly codec: ParamCodec<unknown> }
  | { readonly key: string; readonly location: 'body'; readonly name: 'body'; readonly codec: BodyCodec<unknown> }
  | { readonly key: string; readonly location: 'part'; readonly name: string; readonly codec: PartCodec<unknown> };

const FIELDS = Symbol('petshop:fields');

/** The constructor objects, until each field has taken its value. */
const INITS = new WeakMap<object, Readonly<Record<string, unknown>>>();

/** Keeps the constructor object for the fields' initializers (`RestAction`'s constructor). */
export function keepInit(action: object, init: object | undefined): void {
  if (init) INITS.set(action, init as Record<string, unknown>);
}

/**
 * The declared fields of an action, in the order of its constructor object's keys, then the others in declaration
 * order (the query lists the parameters in the order the caller wrote them).
 */
export function fieldsInOrder(action: object): readonly FieldSpec[] {
  const fields = fieldsOf(action.constructor);
  const init = INITS.get(action);
  if (!init) return fields;
  const keys = Object.keys(init);
  const rank = (spec: FieldSpec) => {
    const index = keys.indexOf(spec.key);
    return index < 0 ? keys.length : index;
  };
  return [...fields].sort((a, b) => rank(a) - rank(b));
}

/** The declared fields of an action class (its own and the inherited ones, in declaration order). */
export function fieldsOf(actionClass: object): readonly FieldSpec[] {
  const metadata = (actionClass as { [Symbol.metadata]?: Record<PropertyKey, unknown> | null })[Symbol.metadata as typeof Symbol.metadata];
  return (metadata?.[FIELDS] as FieldSpec[] | undefined) ?? [];
}

type FieldDecorator<T> = <V extends T | undefined>(value: undefined, context: ClassFieldDecoratorContext<object, V>) => (this: object, initial: V) => V;

function declare<T>(spec: Omit<FieldSpec, 'key'>): FieldDecorator<T> {
  return <V extends T | undefined>(_value: undefined, context: ClassFieldDecoratorContext<object, V>) => {
    const key = String(context.name);
    const metadata = context.metadata as Record<PropertyKey, unknown>;
    // the subclass's own list (the metadata inherits the superclass's through the prototype)
    const own = Object.hasOwn(metadata, FIELDS) ? (metadata[FIELDS] as FieldSpec[]) : (metadata[FIELDS] = [...((metadata[FIELDS] as FieldSpec[]) ?? [])]);
    own.push({ ...spec, key } as FieldSpec);
    return function (this: object, initial: V): V {
      const value = INITS.get(this)?.[key];
      return value === undefined ? initial : (value as V);
    };
  };
}

/** A path parameter (`:name` in the route). */
export function path<T>(name: string, codec: ParamCodec<T>): FieldDecorator<T> {
  return declare<T>({ location: 'path', name, codec: codec as ParamCodec<unknown> });
}

/** A query parameter (`?name=...`). */
export function query<T>(name: string, codec: ParamCodec<T>): FieldDecorator<T> {
  return declare<T>({ location: 'query', name, codec: codec as ParamCodec<unknown> });
}

/** The whole request body. */
export function body<T>(codec: BodyCodec<T>): FieldDecorator<T> {
  return declare<T>({ location: 'body', name: 'body', codec: codec as BodyCodec<unknown> });
}

/** Parts of a `multipart/form-data` body (files) under a name. */
export function part<T>(name: string, codec: PartCodec<T>): FieldDecorator<T> {
  return declare<T>({ location: 'part', name, codec: codec as PartCodec<unknown> });
}
