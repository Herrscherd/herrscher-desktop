import { readFileSync } from "node:fs";

const css = readFileSync(new URL("../theme.css", import.meta.url), "utf8");

function blockOf(selector: string): string {
  const start = css.indexOf(`${selector} {`);
  if (start === -1) throw new Error(`bloc ${selector} absent de theme.css`);
  return css.slice(start, css.indexOf("\n}", start));
}

export function declarationsOf(selector: string): Record<string, string> {
  const declarations = [...blockOf(selector).matchAll(/^\s*--([\w-]+):\s*(.+);$/gm)].map(
    ([, name = "", value = ""]) => [name, value],
  );
  return Object.fromEntries(declarations);
}

export function propertiesOf(selector: string): Record<string, string> {
  const properties = [...blockOf(selector).matchAll(/^\s*([\w-]+):\s*(.+);$/gm)].map(
    ([, name = "", value = ""]) => [name, value],
  );
  return Object.fromEntries(properties);
}

const rootTokens = declarationsOf(":root");

export function resolveVars(value: string): string {
  return value.replace(/var\(--([\w-]+)\)/g, (_reference, name: string) => {
    const resolved: string | undefined = rootTokens[name];
    if (resolved === undefined) throw new Error(`jeton ${name} absent de :root`);
    return resolved;
  });
}
