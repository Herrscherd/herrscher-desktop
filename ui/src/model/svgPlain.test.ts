import { describe, expect, it } from "vitest";
import { isPlainSvg, maxPluginSvgLength } from "./svgPlain";

describe("isPlainSvg", () => {
  it("accepts a plain svg drawing", () => {
    expect(isPlainSvg('<svg viewBox="0 0 24 24"><path d="M0 0h24"/></svg>')).toBe(true);
  });

  it.each([
    ["a script element", "<svg><script>alert(1)</script></svg>"],
    ["an event handler", '<svg onload="x()"><path/></svg>'],
    ["a foreign object", "<svg><foreignObject></foreignObject></svg>"],
    ["an external reference", '<svg><use href="https://example.test/a.svg#b"/></svg>'],
    ["a javascript url", '<svg><a href="javascript:x()"><path/></a></svg>'],
    ["an entity", "<!DOCTYPE svg [<!ENTITY x SYSTEM 'f'>]><svg/>"],
    ["text that is not svg", "<div>hello</div>"],
    ["an oversized drawing", `<svg>${"a".repeat(maxPluginSvgLength)}</svg>`],
  ])("rejects %s", (_, svg) => {
    expect(isPlainSvg(svg)).toBe(false);
  });
});
