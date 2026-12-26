import type { Language } from ".";

export interface NamedPart {
  text: string;
  named: boolean;
}

const slot = "\u0000";

function around(template: (value: string) => string): [string, string] {
  const [before = "", after = ""] = template(slot).split(slot);
  return [before, after];
}

export function namedParts(
  names: readonly string[],
  language: Language,
  sentence: (names: string) => string,
  phrase: (name: string, value: string) => string = (_, value) => value,
): NamedPart[] {
  const [before, after] = around(sentence);
  const listed = new Intl.ListFormat(language, { type: "conjunction" }).formatToParts(names);
  const middle = listed.flatMap(({ type, value }): NamedPart[] => {
    if (type !== "element") {
      return [{ text: value, named: false }];
    }
    const [lead, trail] = around((inner) => phrase(value, inner));
    return [
      { text: lead, named: false },
      { text: value, named: true },
      { text: trail, named: false },
    ];
  });
  return [{ text: before, named: false }, ...middle, { text: after, named: false }].filter(
    (part) => part.text !== "",
  );
}
