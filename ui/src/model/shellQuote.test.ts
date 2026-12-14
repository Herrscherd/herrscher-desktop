import { execFileSync } from "node:child_process";
import { describe, expect, it } from "vitest";
import { shellQuote } from "./shellQuote";

describe("shellQuote", () => {
  it("leaves plain words untouched", () => {
    expect(shellQuote("--name=pixel")).toBe("--name=pixel");
    expect(shellQuote("discord:1234")).toBe("discord:1234");
  });

  it("quotes empty words, spaces and shell metacharacters", () => {
    expect(shellQuote("")).toBe("''");
    expect(shellQuote("a b")).toBe("'a b'");
    expect(shellQuote("$(rm -rf ~)`x`;|&<>")).toBe("'$(rm -rf ~)`x`;|&<>'");
  });

  it("escapes single quotes and keeps newlines literal", () => {
    expect(shellQuote("it's\nfine")).toBe("'it'\\''s\nfine'");
  });

  it("round-trips through a POSIX shell as one argument", () => {
    const samples = ["--soul=Tu es 'calme' ; \"\" $HOME\n\\ `id`", "", "éàü ✓", "--name=a*b?c"];
    for (const sample of samples) {
      const echoed = execFileSync("/bin/sh", ["-c", `printf '%s' ${shellQuote(sample)}`], {
        encoding: "utf8",
      });
      expect(echoed).toBe(sample);
    }
  });
});
