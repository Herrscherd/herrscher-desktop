import { render } from "svelte/server";
import { describe, expect, it } from "vitest";
import Icon from "./Icon.svelte";

const svg = '<svg viewBox="0 0 16 16"></svg>';

describe("infobulle de l'icône", () => {
  it("pose le titre sur l'icône décorative", () => {
    expect(render(Icon, { props: { svg, title: "local" } }).body).toContain('title="local"');
  });

  it("pose le titre sur l'icône nommée", () => {
    const { body } = render(Icon, { props: { svg, label: "local", title: "local" } });
    expect(body).toContain('title="local"');
    expect(body).toContain('aria-label="local"');
  });

  it("n'émet aucun attribut title sans titre", () => {
    expect(render(Icon, { props: { svg, label: "local" } }).body).not.toContain("title=");
  });
});
