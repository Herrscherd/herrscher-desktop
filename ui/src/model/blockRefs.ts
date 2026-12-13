import { isRow } from "./wire";

export interface Scope {
  view: Record<string, string>;
  row: unknown;
  object: unknown;
}

export function scopeOf(view: Record<string, string>, object: unknown = undefined): Scope {
  return { view, row: undefined, object };
}

const viewPrefix = "$view.";
const rowPrefix = "$row/";
const objectPrefix = "$object/";

export function readPointer(value: unknown, pointer: string): unknown {
  if (pointer === "") {
    return value;
  }
  if (!pointer.startsWith("/")) {
    return undefined;
  }
  let current: unknown = value;
  for (const token of pointer.slice(1).split("/")) {
    current = childOf(current, unescapeToken(token));
    if (current === undefined) {
      return undefined;
    }
  }
  return current;
}

function unescapeToken(token: string): string {
  return token.replaceAll("~1", "/").replaceAll("~0", "~");
}

const arrayIndex = /^(0|[1-9]\d*)$/;

function childOf(container: unknown, key: string): unknown {
  if (Array.isArray(container)) {
    return arrayIndex.test(key) ? container[Number(key)] : undefined;
  }
  if (isRow(container) && Object.hasOwn(container, key)) {
    return container[key];
  }
  return undefined;
}

export function resolveValue(raw: string, scope: Scope): unknown {
  if (raw.startsWith(viewPrefix)) {
    const name = raw.slice(viewPrefix.length);
    return Object.hasOwn(scope.view, name) ? scope.view[name] : undefined;
  }
  if (raw.startsWith(rowPrefix)) {
    return readPointer(scope.row, `/${raw.slice(rowPrefix.length)}`);
  }
  if (raw.startsWith(objectPrefix)) {
    return readPointer(scope.object, `/${raw.slice(objectPrefix.length)}`);
  }
  return raw;
}

export function textOfValue(value: unknown): string | undefined {
  if (typeof value === "string") {
    return value;
  }
  if (typeof value === "number" && Number.isFinite(value)) {
    return String(value);
  }
  if (typeof value === "boolean") {
    return String(value);
  }
  return undefined;
}

export function resolveParams(
  params: Record<string, string>,
  scope: Scope,
): Record<string, string> {
  const resolved: Record<string, string> = {};
  for (const [name, raw] of Object.entries(params)) {
    const value = textOfValue(resolveValue(raw, scope));
    if (value !== undefined) {
      resolved[name] = value;
    }
  }
  return resolved;
}
