export const hiddenSecret = "••••";

const secretWord =
  "(?:[\\w-]*(?:token|secret|pass|passwd|password|credential|authorization|cookie)[\\w-]*|(?:[\\w-]*[-_])?(?:api)?key|(?:[\\w-]*[-_])?auth|pat)";
const secretFlag = new RegExp(`^--?${secretWord}$`, "i");
const headerFlag = /^(?:-H|--headers?)$/;
const assignment = new RegExp(
  `(^|[^\\w-])(-{0,2}${secretWord}["']?\\s*[=:]\\s*)("[^"]*"|'[^']*'|[^\\s,;&}]+)`,
  "gi",
);
const spacedFlag = new RegExp(`(^|\\s)(--?${secretWord}\\s+)("[^"]*"|'[^']*'|\\S+)`, "gi");
const scheme = /\b(Bearer|Basic|Token)\s+[^\s"',;]+/gi;
const knownToken =
  /\b(?:sk-|rk_|pk_|sk_|gh[opsur]_|github_pat_|glpat-|xox[a-z]-|AKIA|AIza|ya29\.|eyJ)[\w.-]+/g;
const urlAccount = /(\b[a-z][\w+.-]*:\/\/)[^/\s@]+@/gi;
const urlTail = /(\b[a-z][\w+.-]*:\/\/[^\s?#"']*)[?#][^\s"']+/gi;
const opaque = /(?<![\w/.-])(?=[\w+=-]*\d)(?=[\w+=-]*[A-Za-z])[\w+=-]{32,}(?![\w/.])/g;

export function maskedText(value: string): string {
  return value
    .replace(urlAccount, `$1${hiddenSecret}@`)
    .replace(urlTail, `$1?${hiddenSecret}`)
    .replace(scheme, `$1 ${hiddenSecret}`)
    .replace(assignment, (_, lead: string, name: string, secret: string) =>
      /^(?:Bearer|Basic|Token)$/i.test(secret)
        ? `${lead}${name}${secret}`
        : `${lead}${name}${hiddenSecret}`,
    )
    .replace(spacedFlag, `$1$2${hiddenSecret}`)
    .replace(knownToken, hiddenSecret)
    .replace(opaque, hiddenSecret);
}

function maskedArgument(argument: string, previous: string): string {
  if (secretFlag.test(previous)) {
    return hiddenSecret;
  }
  if (headerFlag.test(previous)) {
    const colon = argument.indexOf(":");
    return colon === -1 ? hiddenSecret : `${argument.slice(0, colon)}: ${hiddenSecret}`;
  }
  const equals = argument.indexOf("=");
  const name = equals === -1 ? "" : argument.slice(0, equals);
  return name !== "" && secretFlag.test(`-${name.replace(/^-+/, "")}`)
    ? `${name}=${hiddenSecret}`
    : maskedText(argument);
}

export function maskedCommand(command: string, args: readonly string[]): string {
  return [
    maskedText(command),
    ...args.map((argument, index) => maskedArgument(argument, args[index - 1] ?? "")),
  ].join(" ");
}

export function addressHost(address: string): string {
  return URL.canParse(address) ? new URL(address).host : maskedText(address);
}
