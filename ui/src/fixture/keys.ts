export function canonicalKey(line: string): string {
  const tokens = line.split(" ");
  const positional: string[] = [];
  const flags: string[] = [];
  for (let index = 0; index < tokens.length; index += 1) {
    const token = tokens[index] ?? "";
    if (!token.startsWith("--")) {
      positional.push(token);
    } else if (
      !token.includes("=") &&
      index + 1 < tokens.length &&
      !tokens[index + 1]?.startsWith("--")
    ) {
      flags.push(`${token} ${tokens[index + 1]}`);
      index += 1;
    } else {
      flags.push(token);
    }
  }
  return [...positional, ...flags.sort()].join(" ");
}

export function replyFor(
  replies: Readonly<Record<string, string>>,
  argv: readonly string[],
): string | undefined {
  const wanted = canonicalKey(argv.join(" "));
  const key = Object.keys(replies).find((candidate) => canonicalKey(candidate) === wanted);
  return key === undefined ? undefined : replies[key];
}

export function isUnanswered(
  unanswered: readonly string[] | undefined,
  argv: readonly string[],
): boolean {
  const wanted = canonicalKey(argv.join(" "));
  return unanswered?.some((candidate) => canonicalKey(candidate) === wanted) ?? false;
}
