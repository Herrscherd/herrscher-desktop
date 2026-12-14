export function setReplyArgv(name: string, rule: string): string[] {
  return ["agent", "set-reply", `--name=${name}`, `--rule=${rule}`];
}
