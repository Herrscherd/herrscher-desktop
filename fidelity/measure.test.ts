import assert from "node:assert/strict";
import { after, before, describe, it } from "node:test";
import { type Browser, chromium, type Page } from "playwright";
import { boxFailures } from "./boxes.ts";
import { measureBoxElements } from "./measure.ts";
import type { BoxCheck } from "./viewport.ts";

const fixture = `<!doctype html>
<html><body style="margin:0;font:14px sans-serif">
  <div data-fid="review-thread-card" style="position:absolute;left:0;top:0;width:200px;height:60px">
    <button data-fid="ok" style="position:absolute;left:10px;top:10px;width:60px;height:24px;padding:0">Ok</button>
    <button data-fid="cut" style="position:absolute;left:80px;top:10px;width:60px;height:24px;padding:0"><span style="display:block;overflow:hidden;white-space:nowrap;text-overflow:ellipsis;width:100%">Résoudre définitivement</span></button>
  </div>
  <button data-fid="out" style="position:absolute;left:250px;top:10px;width:60px;height:24px;padding:0">Out</button>
  <div data-fid="row" style="position:absolute;left:0;top:100px;width:300px"><span>Sur une ligne</span></div>
  <div data-fid="wrapped" style="position:absolute;left:0;top:140px;width:60px"><span>12 000 jetons par tour</span></div>
  <select data-fid="choice" style="position:absolute;left:0;top:200px;width:300px;appearance:none"><option>Quand on le mentionne</option></select>
  <select data-fid="cut-choice" style="position:absolute;left:0;top:230px;width:80px;appearance:none"><option>Quand on le mentionne</option></select>
  <div data-fid="twice" style="position:absolute;left:0;top:300px;width:80px;height:20px">Un</div>
  <div data-fid="twice" style="position:absolute;left:100px;top:300px;width:80px;height:20px;overflow:hidden;white-space:nowrap;text-overflow:ellipsis">Résoudre définitivement</div>
  <div data-fid="twice" style="position:absolute;left:200px;top:300px;width:80px;height:20px">Trois</div>
</body></html>`;

const containment = (inner: string): BoxCheck => ({
  name: "Preuve",
  route: "/",
  ready: "review-thread-card",
  inside: [{ inner, outer: "review-thread-card" }],
  untruncated: [],
  apart: [],
  oneLine: [],
});

const truncation: BoxCheck = {
  name: "Preuve",
  route: "/",
  ready: "review-thread-card",
  inside: [],
  untruncated: ["cut"],
  apart: [],
  oneLine: [],
};

describe("measureBoxElements dans Chromium", () => {
  let browser: Browser;
  let page: Page;

  before(async () => {
    browser = await chromium.launch();
    page = await browser.newPage();
    await page.setContent(fixture);
  });

  after(async () => {
    await browser.close();
  });

  it("ne signale rien pour un bouton entier dans sa carte", async () => {
    const measured = new Map(Object.entries(await page.evaluate(measureBoxElements)));
    assert.equal(measured.get("ok")?.truncated, false);
    assert.deepEqual(boxFailures(containment("ok"), measured), []);
  });

  it("signale le choix coupé d'un menu, pas celui qui tient", async () => {
    const measured = await page.evaluate(measureBoxElements);
    assert.equal(measured.choice?.truncated, false);
    assert.equal(measured["cut-choice"]?.truncated, true);
  });

  it("signale un libellé tronqué", async () => {
    const measured = new Map(Object.entries(await page.evaluate(measureBoxElements)));
    assert.equal(measured.get("cut")?.truncated, true);
    assert.deepEqual(boxFailures(truncation, measured), ["cut est tronqué"]);
  });

  it("distingue un texte sur une ligne d'un texte qui passe à la ligne", async () => {
    const measured = new Map(Object.entries(await page.evaluate(measureBoxElements)));
    const check = { ...truncation, untruncated: [], oneLine: ["row", "wrapped"] };
    assert.deepEqual(boxFailures(check, measured), ["wrapped passe à la ligne"]);
  });

  it("réunit les éléments qui partagent un data-fid", async () => {
    const measured = new Map(Object.entries(await page.evaluate(measureBoxElements)));
    assert.deepEqual(measured.get("twice")?.rect, { left: 0, top: 300, right: 280, bottom: 320 });
    assert.equal(measured.get("twice")?.truncated, true);
  });

  it("signale un bouton qui sort de sa carte", async () => {
    const measured = new Map(Object.entries(await page.evaluate(measureBoxElements)));
    assert.deepEqual(boxFailures(containment("out"), measured), [
      "out sort de review-thread-card : à droite de 110 px",
    ]);
  });
});
