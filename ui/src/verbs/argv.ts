import { type AnyVerb, declaredVerbs, type VerbShape } from "./declare";

export type Scalar = string | number | boolean | readonly string[] | undefined;

export type NamedInput = Partial<Record<string, Scalar>>;

export function argvOf(
  verb: VerbShape,
  named: NamedInput,
  operands: readonly string[] = [],
): string[] {
  if (!verb.open && !declaredVerbs().includes(verb as AnyVerb)) {
    throw new Error(`verb ${verb.path.join(" ")}: not declared in the verb layer`);
  }
  for (const operand of operands) {
    if (operand.startsWith("--")) {
      throw new Error(`verb ${verb.path.join(" ")}: an operand cannot begin with "--"`);
    }
  }
  return [...verb.path, ...operands, ...flagsOf(verb, named), ...(verb.json ? ["--json"] : [])];
}

export function pluginArgv(
  path: readonly string[],
  params: Record<string, string>,
  json: boolean,
): string[] {
  return argvOf({ path, params: {}, operands: [], json, open: true }, params);
}

function flagsOf(verb: VerbShape, named: NamedInput): string[] {
  const declared = Object.keys(verb.params);
  const given = Object.keys(named).filter((name) => named[name] !== undefined);
  if (!verb.open) {
    const unknown = given.filter((name) => !declared.includes(name));
    if (unknown.length > 0) {
      throw new Error(`verb ${verb.path.join(" ")}: unknown parameter ${unknown.join(", ")}`);
    }
    const missing = declared.filter(
      (name) => (verb.params[name]?.required ?? false) && named[name] === undefined,
    );
    if (missing.length > 0) {
      throw new Error(`verb ${verb.path.join(" ")}: missing parameter ${missing.join(", ")}`);
    }
  }
  const names = verb.open ? given : declared;
  return names.flatMap((name) => flagTokens(name, named[name]));
}

function flagTokens(name: string, value: Scalar): string[] {
  if (value === undefined || value === false) {
    return [];
  }
  if (value === true) {
    return [`--${name}`];
  }
  const rendered = Array.isArray(value) ? value.join(",") : String(value);
  return [`--${name}=${rendered}`];
}

export function paramUsage(param: {
  name: string;
  required: boolean;
  valueRequired: boolean;
}): string {
  if (param.required) {
    return `--${param.name} <${param.name}>`;
  }
  if (param.valueRequired) {
    return `[--${param.name} <${param.name}>]`;
  }
  return `[--${param.name}]`;
}
