import { type AnyVerb, declaredVerbs, type VerbShape } from "./declare";

export type Scalar = string | number | boolean | readonly string[] | undefined;

export type VerbInput = Partial<Record<string, Scalar>> & { operands?: readonly string[] };

export function argvOf(verb: VerbShape, input: VerbInput): string[] {
  if (!verb.open && !declaredVerbs().includes(verb as AnyVerb)) {
    throw new Error(`verb ${verb.path.join(" ")}: not declared in the verb layer`);
  }
  const { operands = [], ...named } = input;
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

function flagsOf(verb: VerbShape, named: Partial<Record<string, Scalar>>): string[] {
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
