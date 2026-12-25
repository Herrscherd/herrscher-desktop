import { describe, expect, it } from "vitest";
import { appendDictated, dictatedText, dictationOf } from "./dictation";

const heard = (transcript: string, isFinal = true) => ({ isFinal, 0: { transcript } });

describe("dictationOf", () => {
  class Standard {}
  class Prefixed {}

  it("prefers the standard recogniser, then the prefixed one, then none", () => {
    const host = { SpeechRecognition: Standard, webkitSpeechRecognition: Prefixed };
    expect(dictationOf(host as never)).toBe(Standard);
    expect(dictationOf({ webkitSpeechRecognition: Prefixed } as never)).toBe(Prefixed);
    expect(dictationOf({})).toBeNull();
  });
});

describe("dictatedText", () => {
  it("keeps only the final words heard since the last event", () => {
    const results = [heard("déjà écrit"), heard(" lance les tests "), heard("puis", false)];
    expect(dictatedText({ resultIndex: 1, results })).toBe("lance les tests");
  });

  it("joins the phrases of one event and drops the empty ones", () => {
    const results = [heard("lance"), heard("  "), heard("les tests")];
    expect(dictatedText({ resultIndex: 0, results })).toBe("lance les tests");
  });
});

describe("appendDictated", () => {
  it.each([
    ["", "bonjour", "bonjour"],
    ["Alors", "bonjour", "Alors bonjour"],
    ["Alors ", "bonjour", "Alors bonjour"],
    ["Alors\n", "bonjour", "Alors\nbonjour"],
    ["Alors", "", "Alors"],
  ])("after %j, hearing %j gives %j", (draft, spoken, text) => {
    expect(appendDictated(draft, spoken)).toBe(text);
  });
});
