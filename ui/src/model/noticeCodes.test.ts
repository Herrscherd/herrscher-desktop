import { describe, expect, it } from "vitest";
import schema from "../../../schema/protocol.schema.json";
import en from "../i18n/en.json";
import fr from "../i18n/fr.json";
import { knownNotices } from "./health";

interface ContractNotice {
  code: number;
  key: string;
  params: string[];
}

const contractNotices: ContractNotice[] = schema.$defs.Notice.properties.code["x-notice-codes"];
const catalogs = { fr, en } as const;

function placeholdersOf(message: string): string[] {
  return [...message.matchAll(/\{(\w+)\}/g)].map((match) => String(match[1]));
}

const paramsRenderedOutsideTheMessage = new Map<number, readonly string[]>([[43, ["Command"]]]);

describe("notice codes of the vendored contract", () => {
  it("reads one entry per code", () => {
    expect(contractNotices.length).toBeGreaterThan(0);
  });

  it("lists in the desktop table exactly the codes of the contract", () => {
    expect([...knownNotices.keys()].sort((a, b) => a - b)).toEqual(
      contractNotices.map((notice) => notice.code),
    );
  });

  it.each(contractNotices)("knows code $code", ({ code }) => {
    expect(knownNotices.has(code)).toBe(true);
  });

  it.each(contractNotices)("declares the parameters of code $code", ({ code, params }) => {
    expect([...(knownNotices.get(code)?.args ?? [])].sort()).toEqual(params);
  });

  it.each(contractNotices)("translates the message of code $code in every language", ({ code }) => {
    const key = knownNotices.get(code)?.key ?? "";
    for (const catalog of Object.values(catalogs)) {
      const message: unknown = catalog[key as keyof typeof fr];
      expect(typeof message === "string" && message.trim() !== "").toBe(true);
    }
  });

  it.each(contractNotices)(
    "renders in every message of code $code exactly the declared parameters, but those rendered outside it",
    ({ code, params }) => {
      const key = knownNotices.get(code)?.key ?? "";
      const renderedOutside = paramsRenderedOutsideTheMessage.get(code) ?? [];
      const expected = params
        .filter((param) => !renderedOutside.includes(param))
        .map((param) => param.toLowerCase())
        .sort();
      for (const catalog of Object.values(catalogs)) {
        const message = catalog[key as keyof typeof fr] ?? "";
        expect([...new Set(placeholdersOf(message))].sort()).toEqual(expected);
      }
    },
  );
});
