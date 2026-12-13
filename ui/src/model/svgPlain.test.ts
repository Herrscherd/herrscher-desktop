import { describe, expect, it } from "vitest";
import { isIconFileSize, isPlainSvg, maxPluginSvgLength } from "./svgPlain";

describe("isIconFileSize", () => {
  it("accepts a file up to the plugin icon size and refuses one byte more", () => {
    expect(isIconFileSize(maxPluginSvgLength)).toBe(true);
    expect(isIconFileSize(maxPluginSvgLength + 1)).toBe(false);
  });
});

describe("isPlainSvg", () => {
  it("accepts a plain svg drawing", () => {
    expect(isPlainSvg('<svg viewBox="0 0 24 24"><path d="M0 0h24"/></svg>')).toBe(true);
  });

  it("accepts a self-closing root and a file with a prolog and a trailing newline", () => {
    expect(isPlainSvg("<svg/>")).toBe(true);
    expect(
      isPlainSvg(
        '<?xml version="1.0" encoding="UTF-8"?>\n<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24">\n  <circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" stroke-width="2"/>\n</svg>\n',
      ),
    ).toBe(true);
  });

  it.each([
    ["a script element", "<svg><script>alert(1)</script></svg>"],
    ["an event handler", '<svg onload="x()"><path/></svg>'],
    ["an event handler without a space", "<svg/onload=alert(1)/>"],
    ["an event handler after a quote", '<svg><path d="M0" onclick="x()"/></svg>'],
    ["an uppercase event handler", '<svg ONLOAD="x()"/>'],
    ["a foreign object", "<svg><foreignObject></foreignObject></svg>"],
    ["an external reference", '<svg><use href="https://example.test/a.svg#b"/></svg>'],
    ["an xlink reference", '<svg><image xlink:href="https://example.test/a.png"/></svg>'],
    ["a javascript url", '<svg><a href="javascript:x()"><path/></a></svg>'],
    ["a link element", "<svg><a><path/></a></svg>"],
    ["a url paint server", '<svg><path fill="url(#x)" d="M0"/></svg>'],
    ["an entity", "<!DOCTYPE svg [<!ENTITY x SYSTEM 'f'>]><svg/>"],
    ["an entity reference", '<svg><path d="&#106;"/></svg>'],
    ["a style attribute", '<svg><path style="fill:red" d="M0"/></svg>'],
    ["text that is not svg", "<div>hello</div>"],
    ["two roots", "<svg/><svg/>"],
    ["an unclosed root", "<svg><path/>"],
    ["an oversized drawing", `<svg>${"a".repeat(maxPluginSvgLength)}</svg>`],
    ["an empty value", "   "],
    ["a stylesheet processing instruction", '<?xml-stylesheet href="a.css"?><svg/>'],
    ["a self-closed closing tag", "<svg></svg/>"],
    ["a self-closed closing tag inside the root", "<svg><path></path/></svg>"],
  ])("rejects %s", (_, svg) => {
    expect(isPlainSvg(svg)).toBe(false);
  });
});
