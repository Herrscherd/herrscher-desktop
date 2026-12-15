import { mkdir, readFile, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { type Browser, chromium, type Page } from "playwright";
import {
  compareScreen,
  type Divergence,
  describeDivergence,
  failsGate,
  type Snapshot,
  styleProperties,
} from "./diff.ts";

interface Screen {
  name: string;
  maquette: string;
  route: string;
  ready: string;
  status: "conforme" | "en-cours";
}

interface Config {
  viewport: { width: number; height: number };
  screens: Screen[];
}

interface Measured {
  fid: string;
  snapshot: Snapshot;
}

interface FontFiles {
  maquette: string[];
  app: string[];
}

interface ScreenResult {
  screen: Screen;
  divergences: Divergence[];
  pixelsDiffering: number | null;
  fonts: FontFiles | null;
  error: string | null;
}

const fidelityDir = import.meta.dirname;
const repoDir = resolve(fidelityDir, "..");
const reportDir = resolve(fidelityDir, "report");
const appOrigin = process.env.FIDELITY_APP_URL ?? "http://localhost:4173";
const maquetteLocale = "fr-FR";
const stillCss =
  "*,*::before,*::after{animation:none!important;transition:none!important;caret-color:transparent!important}";

const config: Config = JSON.parse(await readFile(resolve(fidelityDir, "screens.json"), "utf8"));

function measureFidBlocks(properties: string[]): Measured[] {
  return [...document.querySelectorAll<HTMLElement>("[data-fid]")].map((element) => {
    const rect = element.getBoundingClientRect();
    const computed = getComputedStyle(element);
    const styles = Object.fromEntries(
      properties.map((property) => [property, computed.getPropertyValue(property)]),
    );
    return {
      fid: element.dataset.fid ?? "",
      snapshot: {
        box: { x: rect.x, y: rect.y, width: rect.width, height: rect.height },
        styles,
      },
    };
  });
}

async function openPage(browser: Browser, url: string, ready: string) {
  const page = await browser.newPage({
    viewport: config.viewport,
    deviceScaleFactor: 1,
    locale: maquetteLocale,
  });
  await page.goto(url, { waitUntil: "load" });
  await page.addStyleTag({ content: stillCss });
  await page.waitForSelector(`[data-fid="${ready}"]`, { timeout: 30_000 });
  await page.evaluate(() => document.fonts.ready);
  return page;
}

async function measure(page: Page): Promise<Measured[]> {
  return page.evaluate(measureFidBlocks, [...styleProperties]);
}

async function fontFilesOf(page: Page): Promise<string[]> {
  return page.evaluate(() =>
    performance
      .getEntriesByType("resource")
      .map((entry) => entry.name)
      .filter((name) => name.endsWith(".woff2")),
  );
}

function pngDataUrl(png: Buffer): string {
  return `data:image/png;base64,${png.toString("base64")}`;
}

async function comparePixels(
  page: Page,
  expected: Buffer,
  actual: Buffer,
): Promise<{ differing: number; diff: Buffer }> {
  await page.setContent("<!doctype html><canvas></canvas>");
  const result = await page.evaluate(
    async ([expectedSrc, actualSrc]) => {
      const load = (src: string) =>
        new Promise<HTMLImageElement>((resolveImage, rejectImage) => {
          const image = new Image();
          image.onload = () => resolveImage(image);
          image.onerror = () => rejectImage(new Error("image"));
          image.src = src;
        });
      const [left, right] = await Promise.all([load(expectedSrc), load(actualSrc)]);
      const width = Math.max(left.width, right.width);
      const height = Math.max(left.height, right.height);
      const pixelsOf = (image: HTMLImageElement) => {
        const scratch = document.createElement("canvas");
        scratch.width = width;
        scratch.height = height;
        const context = scratch.getContext("2d");
        context?.drawImage(image, 0, 0);
        return context?.getImageData(0, 0, width, height).data ?? new Uint8ClampedArray();
      };
      const leftPixels = pixelsOf(left);
      const rightPixels = pixelsOf(right);
      const output = new ImageData(width, height);
      let differing = 0;
      for (let index = 0; index < leftPixels.length; index += 4) {
        const same = [0, 1, 2, 3].every(
          (channel) => (leftPixels[index + channel] ?? 0) === (rightPixels[index + channel] ?? 0),
        );
        if (same) {
          const red = leftPixels[index] ?? 0;
          const green = leftPixels[index + 1] ?? 0;
          const blue = leftPixels[index + 2] ?? 0;
          const gray = Math.round(red * 0.3 + green * 0.59 + blue * 0.11);
          output.data.set([gray, gray, gray, 255], index);
        } else {
          differing += 1;
          output.data.set([255, 0, 0, 255], index);
        }
      }
      const canvas = document.querySelector("canvas");
      if (canvas === null) {
        throw new Error("canvas");
      }
      canvas.width = width;
      canvas.height = height;
      canvas.getContext("2d")?.putImageData(output, 0, 0);
      return { differing, diffUrl: canvas.toDataURL("image/png") };
    },
    [pngDataUrl(expected), pngDataUrl(actual)] as const,
  );
  const encoded = result.diffUrl.replace(/^data:image\/png;base64,/, "");
  return { differing: result.differing, diff: Buffer.from(encoded, "base64") };
}

async function runScreen(browser: Browser, screen: Screen): Promise<ScreenResult> {
  const screenDir = resolve(reportDir, screen.name);
  await mkdir(screenDir, { recursive: true });
  const maquettePage = await openPage(
    browser,
    `file://${resolve(repoDir, screen.maquette)}`,
    screen.ready,
  );
  const appPage = await openPage(
    browser,
    new URL(screen.route, appOrigin).toString(),
    screen.ready,
  );
  try {
    const maquetteBlocks = await measure(maquettePage);
    const appBlocks = await measure(appPage);
    const maquetteShot = await maquettePage.screenshot();
    const appShot = await appPage.screenshot();
    await writeFile(resolve(screenDir, "maquette.png"), maquetteShot);
    await writeFile(resolve(screenDir, "app.png"), appShot);
    const diffPage = await browser.newPage();
    const pixels = await comparePixels(diffPage, maquetteShot, appShot);
    await diffPage.close();
    await writeFile(resolve(screenDir, "diff.png"), pixels.diff);
    const divergences = compareScreen(maquetteBlocks, appBlocks);
    await writeFile(resolve(screenDir, "divergences.json"), JSON.stringify(divergences, null, 2));
    const fonts = { maquette: await fontFilesOf(maquettePage), app: await fontFilesOf(appPage) };
    await writeFile(resolve(screenDir, "fonts.json"), JSON.stringify(fonts, null, 2));
    return { screen, divergences, pixelsDiffering: pixels.differing, fonts, error: null };
  } finally {
    await maquettePage.context().close();
    await appPage.context().close();
  }
}

function markdownFor(result: ScreenResult): string {
  const header = `## ${result.screen.name} (${result.screen.status})`;
  const error = result.error === null ? [] : [`Erreur : ${result.error}`];
  const pixels =
    result.pixelsDiffering === null ? [] : [`Pixels différents : ${result.pixelsDiffering}`];
  const fonts =
    result.fonts === null
      ? []
      : [
          `Polices maquette : ${result.fonts.maquette.join(", ") || "aucune"}`,
          `Polices app : ${result.fonts.app.join(", ") || "aucune"}`,
        ];
  const body =
    result.divergences.length === 0
      ? ["Aucun écart structurel."]
      : result.divergences.map((divergence) => `- ${describeDivergence(divergence)}`);
  return [header, "", ...error, ...pixels, ...fonts, ...body, ""].join("\n");
}

const browser = await chromium.launch({ args: ["--font-render-hinting=none"] });
const results: ScreenResult[] = [];
try {
  for (const screen of config.screens) {
    try {
      results.push(await runScreen(browser, screen));
    } catch (error) {
      results.push({
        screen,
        divergences: [],
        pixelsDiffering: null,
        fonts: null,
        error: error instanceof Error ? error.message : String(error),
      });
    }
  }
} finally {
  await browser.close();
}

await mkdir(reportDir, { recursive: true });
const summary = ["# Banc de fidélité", "", ...results.map(markdownFor)].join("\n");
await writeFile(resolve(reportDir, "summary.md"), summary);
process.stdout.write(`${summary}\n`);

if (results.some((result) => failsGate(result.screen.status, result))) {
  process.exitCode = 1;
}
