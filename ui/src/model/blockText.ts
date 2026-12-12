export function pluginText(value: string, translate: (key: string) => string): string {
  return value === "" ? "" : translate(value);
}
