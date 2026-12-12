export function flagArg(name: string, value: string): string[] {
  return value.startsWith("--") ? [`--${name}=${value}`] : [`--${name}`, value];
}

export function commandArgv(
  verb: string[],
  params: Record<string, string>,
  json: boolean,
): string[] {
  const flags = Object.entries(params).flatMap(([name, value]) => flagArg(name, value));
  return json ? [...verb, "--json", ...flags] : [...verb, ...flags];
}
