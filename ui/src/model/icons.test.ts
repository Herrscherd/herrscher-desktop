import { describe, expect, it } from "vitest";
import { neutralIcon, resolveIcon } from "./icons";

const plain = '<svg viewBox="0 0 24 24"><path d="M0 0h24"/></svg>';

describe("resolveIcon", () => {
  it("renders a plugin svg that passes the plain check, trailing newline included", () => {
    expect(resolveIcon("mark.svg", { "mark.svg": `${plain}\n` })).toEqual({
      kind: "svg",
      svg: `${plain}\n`,
    });
  });

  it("falls back to the neutral icon when the plugin svg carries a handler", () => {
    expect(
      resolveIcon("mark.svg", { "mark.svg": '<svg onload="x()"><path d="M0"/></svg>' }),
    ).toEqual({ kind: "native", name: neutralIcon });
  });

  it("falls back when the named svg is absent or the name is not an svg file", () => {
    expect(resolveIcon("mark.svg", {})).toEqual({ kind: "native", name: neutralIcon });
    expect(resolveIcon("mark", { mark: plain })).toEqual({ kind: "native", name: neutralIcon });
  });

  it("keeps a native icon name", () => {
    expect(resolveIcon("bell", {})).toEqual({ kind: "native", name: "bell" });
  });

  it("keeps a user svg stored as the icon when it passes the filter", () => {
    const svg = '<svg viewBox="0 0 16 16"><path d="M0 0h16v16H0z"/></svg>';
    expect(resolveIcon(svg, {})).toEqual({ kind: "svg", svg });
  });

  it("falls back to the neutral icon for a stored svg that the filter refuses", () => {
    expect(resolveIcon('<svg onload="alert(1)"><path d="M0 0"/></svg>', {})).toEqual({
      kind: "native",
      name: neutralIcon,
    });
  });
});
