import { createHash } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { type Browser, chromium, type Page, type Response } from "playwright";
import { boxFailures } from "./boxes.ts";
import {
  channelTolerance,
  compareScreen,
  type Divergence,
  describeDivergence,
  failsGate,
  measuredStatus,
  type Snapshot,
  styleProperties,
} from "./diff.ts";
import { fontFacesOf, maquetteFontCss } from "./fonts.ts";
import { measureBoxElements } from "./measure.ts";
import { animationsEnded, settledAt } from "./settle.ts";
import {
  type BoxCheck,
  loadConfig,
  type Screen,
  screensNamed,
  type Viewport,
  viewportOf,
} from "./viewport.ts";

interface Measured {
  fid: string;
  snapshot: Snapshot;
}

interface FontFile {
  file: string;
  sha256: string;
}

interface FontFiles {
  maquette: FontFile[];
  app: FontFile[];
}

interface ScreenResult {
  screen: Screen;
  divergences: Divergence[];
  pixelsDiffering: number | null;
  fonts: FontFiles | null;
  error: string | null;
}

interface BoxCheckResult {
  check: BoxCheck;
  failures: string[];
  error: string | null;
}

interface OpenedPage {
  page: Page;
  fonts: () => Promise<FontFile[]>;
}

const fidelityDir = import.meta.dirname;
const repoDir = resolve(fidelityDir, "..");
const reportDir = resolve(fidelityDir, "report");
const appOrigin = process.env.FIDELITY_APP_URL ?? "http://localhost:4173";
const maquetteLocale = "fr-FR";
const maquetteFontOrigin = "https://fidelity.invalid/fonts/";
const googleFontsUrls = /^https:\/\/fonts\.(googleapis|gstatic)\.com\//;
const stillCss =
  "*,*::before,*::after{animation:none!important;transition:none!important;caret-color:transparent!important}";

const fontFaces = fontFacesOf(await readFile(resolve(repoDir, "ui/src/fonts.css"), "utf8"));
const packagedMaquetteFontCss = maquetteFontCss(fontFaces, maquetteFontOrigin);

const config = loadConfig(await readFile(resolve(fidelityDir, "screens.json"), "utf8"));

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

async function fontFileOf(response: Response): Promise<FontFile> {
  const body = await response.body();
  return {
    file: new URL(response.url()).pathname.split("/").pop() ?? response.url(),
    sha256: createHash("sha256").update(body).digest("hex"),
  };
}

function watchFonts(page: Page): () => Promise<FontFile[]> {
  const loads: Promise<FontFile>[] = [];
  page.on("response", (response) => {
    if (response.url().endsWith(".woff2")) {
      loads.push(fontFileOf(response));
    }
  });
  return async () => {
    const files = await Promise.all(loads);
    const bySha = new Map(files.map((font) => [font.sha256, font]));
    return [...bySha.values()].sort((left, right) => left.sha256.localeCompare(right.sha256));
  };
}

async function servePackagedFont(
  route: { fulfill: (options: object) => Promise<void> },
  url: string,
): Promise<void> {
  const face = fontFaces.find(({ file }) => url.endsWith(`/${file}`));
  if (face === undefined) {
    throw new Error(`police inconnue : ${url}`);
  }
  await route.fulfill({
    path: resolve(repoDir, "node_modules", face.pkg, "files", face.file),
    contentType: "font/woff2",
    headers: { "access-control-allow-origin": "*" },
  });
}

function fidSelector(fid: string): string {
  return `[data-fid="${fid}"]`;
}

async function openPage(
  browser: Browser,
  target: { url: string; readySelectors: string[]; packagedFonts: boolean; viewport: Viewport },
): Promise<OpenedPage> {
  const page = await browser.newPage({
    viewport: target.viewport,
    deviceScaleFactor: 1,
    locale: maquetteLocale,
    timezoneId: "UTC",
  });
  try {
    const fonts = watchFonts(page);
    if (target.packagedFonts) {
      await page.route(`${maquetteFontOrigin}*`, (route) =>
        servePackagedFont(route, route.request().url()),
      );
      await page.route(googleFontsUrls, (route) =>
        route.fulfill({ contentType: "text/css", body: "" }),
      );
    }
    const pageErrors: string[] = [];
    page.on("pageerror", (error) => pageErrors.push(`pageerror: ${error.stack ?? error.message}`));
    page.on("console", (message) => {
      if (message.type() === "error" || message.type() === "warning") {
        pageErrors.push(`console.${message.type()}: ${message.text()}`);
      }
    });
    page.on("requestfailed", (request) =>
      pageErrors.push(`requête échouée: ${request.url()} (${request.failure()?.errorText ?? "?"})`),
    );
    await page.goto(target.url, { waitUntil: "load" });
    await page.addStyleTag({
      content: target.packagedFonts ? stillCss + packagedMaquetteFontCss : stillCss,
    });
    try {
      await Promise.all(
        target.readySelectors.map((selector) =>
          page.waitForSelector(selector, { timeout: 30_000 }),
        ),
      );
    } catch (error) {
      const fids = await page.evaluate(() =>
        [...document.querySelectorAll("[data-fid]")].map((node) => node.getAttribute("data-fid")),
      );
      const dialogs = await page.evaluate(() =>
        [...document.querySelectorAll("[role='dialog']")].map(
          (node) =>
            `${node.getAttribute("aria-label") ?? "sans nom"} ${node.outerHTML.slice(0, 240)}`,
        ),
      );
      throw new Error(
        `ready ${target.readySelectors.join(", ")} absent (data-fid présents : ${JSON.stringify(fids)}, dialogues : ${JSON.stringify(dialogs)})\n${pageErrors.join("\n")}`,
        { cause: error },
      );
    }
    await page.evaluate(() => document.fonts.ready);
    const families = fontFaces.map(({ family }) => `16px "${family}"`);
    const loaded = await page.evaluate(async (faces) => {
      await Promise.all(faces.map((face) => document.fonts.load(face)));
      return faces.every((face) => document.fonts.check(face));
    }, families);
    if (!loaded) {
      throw new Error(`polices non chargées : ${target.url}`);
    }
    await waitForLayoutToSettle(page);
    return { page, fonts };
  } catch (error) {
    await page.context().close();
    throw error;
  }
}

const settledFrames = 6;
const maxSettleFrames = 120;

async function waitForLayoutToSettle(page: Page): Promise<void> {
  await page.evaluate(() =>
    Promise.all([...document.images].map((image) => image.decode().catch(() => undefined))),
  );
  await animationsEnded(page);
  const samples: string[] = [];
  for (let frame = 0; frame < maxSettleFrames; frame += 1) {
    samples.push(await page.evaluate(layoutSnapshot));
    if (settledAt(samples, settledFrames) !== undefined) {
      await repaintWhole(page);
      return;
    }
    await page.evaluate(
      () => new Promise<void>((resolve) => requestAnimationFrame(() => resolve())),
    );
  }
  throw new Error(`mise en page instable après ${maxSettleFrames} images`);
}

async function repaintWhole(page: Page): Promise<void> {
  await page.evaluate(async () => {
    const painted = () =>
      new Promise<void>((resolve) =>
        requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
      );
    const root = document.documentElement;
    root.style.clipPath = "inset(100%)";
    await painted();
    root.style.clipPath = "";
    await painted();
  });
}

function layoutSnapshot(): string {
  const blocks = [...document.querySelectorAll<HTMLElement>("[data-fid]")].map((element) => {
    const rect = element.getBoundingClientRect();
    return [element.dataset.fid, rect.x, rect.y, rect.width, rect.height];
  });
  const images = [...document.images].map((image) => [image.complete, image.naturalWidth]);
  return JSON.stringify([blocks, images]);
}

async function measure(page: Page): Promise<Measured[]> {
  return page.evaluate(measureFidBlocks, [...styleProperties]);
}

function pngDataUrl(png: Buffer): string {
  return `data:image/png;base64,${png.toString("base64")}`;
}

async function comparePixels(
  browser: Browser,
  expected: Buffer,
  actual: Buffer,
): Promise<{ differing: number; diff: Buffer }> {
  const page = await browser.newPage();
  try {
    await page.setContent("<!doctype html><canvas></canvas>");
    const result = await page.evaluate(
      async ([expectedSrc, actualSrc, tolerance]) => {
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
            (channel) =>
              Math.abs((leftPixels[index + channel] ?? 0) - (rightPixels[index + channel] ?? 0)) <=
              tolerance,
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
      [pngDataUrl(expected), pngDataUrl(actual), channelTolerance] as const,
    );
    const encoded = result.diffUrl.replace(/^data:image\/png;base64,/, "");
    return { differing: result.differing, diff: Buffer.from(encoded, "base64") };
  } finally {
    await page.context().close();
  }
}

function sameFonts(fonts: FontFiles): boolean {
  const hashes = (files: FontFile[]) => files.map((font) => font.sha256).join(",");
  return hashes(fonts.maquette) === hashes(fonts.app);
}

async function assertWindowSize(page: Page, screen: Screen): Promise<void> {
  const expected = viewportOf(screen, config.viewport);
  const actual = await page.evaluate(() => ({
    width: window.innerWidth,
    height: window.innerHeight,
  }));
  if (actual.width !== expected.width || actual.height !== expected.height) {
    throw new Error(
      `fenêtre inattendue pour ${screen.name} : ${actual.width}x${actual.height} au lieu de ${expected.width}x${expected.height}`,
    );
  }
}

async function scrollToStart(page: Page, fid: string): Promise<void> {
  await page.locator(fidSelector(fid)).evaluate((element) => element.scrollTo({ top: 0 }));
  await waitForLayoutToSettle(page);
}

async function runScreen(browser: Browser, screen: Screen): Promise<ScreenResult> {
  const screenDir = resolve(reportDir, screen.name);
  await mkdir(screenDir, { recursive: true });
  const viewport = viewportOf(screen, config.viewport);
  const opened: OpenedPage[] = [];
  try {
    const maquette = await openPage(browser, {
      url: pathToFileURL(resolve(repoDir, screen.maquette)).href,
      readySelectors:
        screen.maquetteReady === undefined ? screen.ready.map(fidSelector) : [screen.maquetteReady],
      packagedFonts: true,
      viewport,
    });
    opened.push(maquette);
    await assertWindowSize(maquette.page, screen);
    const app = await openPage(browser, {
      url: new URL(screen.route, appOrigin).toString(),
      readySelectors: screen.ready.map(fidSelector),
      packagedFonts: false,
      viewport,
    });
    opened.push(app);
    await assertWindowSize(app.page, screen);
    if (screen.readFromStart !== undefined) {
      await scrollToStart(app.page, screen.readFromStart);
    }
    const maquetteBlocks = await measure(maquette.page);
    const appBlocks = await measure(app.page);
    const maquetteShot = await maquette.page.screenshot();
    const appShot = await app.page.screenshot();
    await writeFile(resolve(screenDir, "maquette.png"), maquetteShot);
    await writeFile(resolve(screenDir, "app.png"), appShot);
    const pixels = await comparePixels(browser, maquetteShot, appShot);
    await writeFile(resolve(screenDir, "diff.png"), pixels.diff);
    const divergences = compareScreen(maquetteBlocks, appBlocks);
    await writeFile(resolve(screenDir, "divergences.json"), JSON.stringify(divergences, null, 2));
    const fonts = { maquette: await maquette.fonts(), app: await app.fonts() };
    await writeFile(resolve(screenDir, "fonts.json"), JSON.stringify(fonts, null, 2));
    if (!sameFonts(fonts)) {
      throw new Error("polices différentes entre la maquette et l'app (voir fonts.json)");
    }
    return { screen, divergences, pixelsDiffering: pixels.differing, fonts, error: null };
  } finally {
    await Promise.all(opened.map(({ page }) => page.context().close()));
  }
}

async function runBoxCheck(browser: Browser, check: BoxCheck): Promise<BoxCheckResult> {
  try {
    const opened = await openPage(browser, {
      url: new URL(check.route, appOrigin).toString(),
      readySelectors: [fidSelector(check.ready)],
      packagedFonts: false,
      viewport: config.viewport,
    });
    try {
      const measured = await opened.page.evaluate(measureBoxElements);
      return {
        check,
        failures: boxFailures(check, new Map(Object.entries(measured))),
        error: null,
      };
    } finally {
      await opened.page.context().close();
    }
  } catch (error) {
    return {
      check,
      failures: [],
      error: error instanceof Error ? error.message : String(error),
    };
  }
}

function boxMarkdownFor(result: BoxCheckResult): string {
  const status = result.error === null && result.failures.length === 0 ? "OK" : "ÉCHEC";
  const body =
    result.error !== null
      ? [`Erreur : ${result.error}`]
      : result.failures.length === 0
        ? ["Toutes les boîtes sont conformes."]
        : result.failures.map((failure) => `- ${failure}`);
  return [`### ${result.check.name} (${status})`, "", ...body, ""].join("\n");
}

function markdownFor(result: ScreenResult): string {
  const status = measuredStatus(result.screen.maxPixelsDiffering, result);
  const header = `## ${result.screen.name} (${status})`;
  const note = result.screen.note === undefined ? [] : [result.screen.note, ""];
  const error = result.error === null ? [] : [`Erreur : ${result.error}`];
  const pixels =
    result.pixelsDiffering === null ? [] : [`Pixels différents : ${result.pixelsDiffering}`];
  const fonts =
    result.fonts === null
      ? []
      : [
          `Polices maquette : ${result.fonts.maquette.map((font) => font.file).join(", ") || "aucune"}`,
          `Polices app : ${result.fonts.app.map((font) => font.file).join(", ") || "aucune"}`,
        ];
  const body =
    result.error !== null
      ? []
      : result.divergences.length === 0
        ? ["Aucun écart structurel."]
        : result.divergences.map((divergence) => `- ${describeDivergence(divergence)}`);
  return [header, "", ...note, ...error, ...pixels, ...fonts, ...body, ""].join("\n");
}

const browser = await chromium.launch({
  args: ["--font-render-hinting=none", "--disable-lcd-text"],
});
const results: ScreenResult[] = [];
const boxResults: BoxCheckResult[] = [];
try {
  const screenFilter = process.env.FIDELITY_SCREENS ?? "";
  for (const screen of screensNamed(config.screens, screenFilter)) {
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
  for (const check of screenFilter === "" ? config.boxChecks : []) {
    boxResults.push(await runBoxCheck(browser, check));
  }
} finally {
  await browser.close();
}

await mkdir(reportDir, { recursive: true });
const summary = [
  "# Banc de fidélité",
  "",
  ...results.map(markdownFor),
  ...(boxResults.length === 0 ? [] : ["## Boîtes", "", ...boxResults.map(boxMarkdownFor)]),
].join("\n");
await writeFile(resolve(reportDir, "summary.md"), summary);
process.stdout.write(`${summary}\n`);

if (
  results.some((result) => failsGate(result.screen, result)) ||
  boxResults.some((result) => result.error !== null || result.failures.length > 0)
) {
  process.exitCode = 1;
}
