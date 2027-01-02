import { describe, expect, it } from "vitest";
import {
  formatAmountInput,
  formatDateTime,
  formatDiskSize,
  formatDollars,
  formatMemory,
  formatPercent,
  formatRatio,
  formatSeconds,
  homePath,
  parseAmountInput,
  parseCapInput,
} from "./format";

describe("formatMemory", () => {
  it("prints a total in gibibytes without decimals", () => {
    expect(formatMemory("en", 32 * 1024 ** 3)).toBe("32 GB");
    expect(formatMemory("en", 15.6 * 1024 ** 3)).toBe("16 GB");
  });

  it("follows the interface language", () => {
    expect(formatMemory("fr", 32 * 1024 ** 3)).toBe("32\u00a0Go");
  });
});

describe("formatDiskSize", () => {
  it("prints gibibytes with one decimal and the spacing of the language", () => {
    expect(formatDiskSize("fr", 1.2 * 1024 ** 3)).toBe("1,2\u00a0Go");
    expect(formatDiskSize("en", 1.2 * 1024 ** 3)).toBe("1.2 GB");
  });
});

describe("formatDollars", () => {
  it("prints a whole amount without decimals", () => {
    expect(formatDollars(5)).toBe("$5");
  });

  it("prints the cents of a whole amount when they are asked for", () => {
    expect(formatDollars(5, { cents: true })).toBe("$5.00");
  });

  it("prints a whole amount of zero without decimals", () => {
    expect(formatDollars(0)).toBe("$0");
  });

  it("prints a fractional amount of one dollar or more with two decimals", () => {
    expect(formatDollars(1.84)).toBe("$1.84");
  });

  it("prints a fractional amount under one dollar with up to three decimals", () => {
    expect(formatDollars(0.5)).toBe("$0.50");
    expect(formatDollars(0.042)).toBe("$0.042");
    expect(formatDollars(0.004)).toBe("$0.004");
  });

  it("shows a non-zero amount that rounds to zero as a bound", () => {
    expect(formatDollars(0.0004)).toBe("<$0.001");
    expect(formatDollars(0.0005)).toBe("$0.001");
  });

  it("bounds a tiny negative amount and never prints a negative zero", () => {
    expect(formatDollars(-0.0004)).toBe(">-$0.001");
    expect(formatDollars(-0)).toBe("$0");
  });
});

describe("a dollar field", () => {
  it("reads back the amount it shows", () => {
    expect(parseAmountInput(formatAmountInput(1234.5))).toBe(1234.5);
  });

  it.each([0.125, 0.001, 1.005, 0.1234])("shows %d without rounding it", (amount) => {
    expect(parseAmountInput(formatAmountInput(amount))).toBe(amount);
  });

  it("shows the same decimal mark in the field as beside it", () => {
    expect(formatAmountInput(5)).toBe("5.00");
  });

  it("refuses a blank or unreadable amount", () => {
    expect(parseAmountInput("  ")).toBeNull();
    expect(parseAmountInput("1,2,3")).toBeNull();
  });

  it.each(["0x10", "0b11", "0o7", "1e3", "Infinity", "-1", "+1", "1 000", ",", "."])(
    "refuses %o, which is not digits around one decimal mark",
    (typed) => {
      expect(parseAmountInput(typed)).toBeNull();
    },
  );

  it.each([
    ["12", 12],
    ["12,", 12],
    [",5", 0.5],
    [" 0.125 ", 0.125],
  ])("reads %o as typed", (typed, amount) => {
    expect(parseAmountInput(typed)).toBe(amount);
  });

  it("reads an emptied cap as no cap", () => {
    expect(parseCapInput("  ")).toBe(0);
    expect(parseCapInput("3,5")).toBe(3.5);
    expect(parseCapInput("trois")).toBeNull();
  });
});

describe("formatSeconds", () => {
  it("prints seconds under a minute", () => {
    expect(formatSeconds("en", 0)).toBe("0 sec");
    expect(formatSeconds("en", 5000)).toBe("5 sec");
    expect(formatSeconds("en", 59499)).toBe("59 sec");
  });

  it("switches to whole minutes from a rounded minute on", () => {
    expect(formatSeconds("en", 59500)).toBe("1 min");
    expect(formatSeconds("en", 120000)).toBe("2 min");
  });

  it("keeps seconds and minutes apart when both are asked in turn", () => {
    expect(formatSeconds("fr", 5000)).toBe("5\u00a0s");
    expect(formatSeconds("fr", 120000)).toBe("2\u00a0min");
    expect(formatSeconds("fr", 5000)).toBe("5\u00a0s");
  });
});

describe("formatDateTime", () => {
  it("formats an ISO instant with an offset as a readable date in the interface language", () => {
    const shown = formatDateTime("en", "2026-12-06T20:19:19+01:00");
    expect(shown).toMatch(/Dec/);
    expect(shown).toMatch(/2026/);
    expect(shown).not.toContain("T");
  });

  it("formats each language with its own conventions", () => {
    const instant = "2026-12-06T20:19:19+01:00";
    expect(formatDateTime("en", instant)).toMatch(/Dec/);
    expect(formatDateTime("fr", instant)).toMatch(/déc/);
  });

  it("keeps the daemon value when it is not a date", () => {
    expect(formatDateTime("fr", "bientôt")).toBe("bientôt");
  });

  it("keeps an empty value empty", () => {
    expect(formatDateTime("fr", "")).toBe("");
  });
});

describe("the figures of the image card", () => {
  it("places the narrow dollar sign where each language puts it", () => {
    expect(formatDollars(0.02, { writtenIn: "fr" })).toBe("0,02\u00a0$");
    expect(formatDollars(0.02, { writtenIn: "en" })).toBe("$0.02");
  });

  it("takes a percentage already counted out of a hundred", () => {
    expect(formatPercent("fr", 115)).toMatch(/^115\s%$/);
    expect(formatPercent("en", 115)).toBe("115%");
  });

  it("keeps one decimal of a contrast ratio", () => {
    expect(formatRatio("fr", 11.254)).toBe("11,3");
    expect(formatRatio("en", 21)).toBe("21");
  });
});

describe("homePath", () => {
  it.each([
    ["/home/sam/.local/bin/claude", "~/.local/bin/claude"],
    ["/Users/sam/bin/codex", "~/bin/codex"],
    ["/usr/bin/codex", "/usr/bin/codex"],
    ["/srv/home/sam/codex", "/srv/home/sam/codex"],
  ])("shortens the home folder of %s only", (path, shown) => {
    expect(homePath(path)).toBe(shown);
  });
});
