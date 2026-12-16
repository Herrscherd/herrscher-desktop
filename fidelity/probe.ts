import { writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import type { Browser, Page } from "playwright";

const probeProperties = [
  "background-color",
  "background-image",
  "border-top-left-radius",
  "border-top-right-radius",
  "border-bottom-left-radius",
  "border-bottom-right-radius",
  "border-top-width",
  "border-top-color",
  "box-shadow",
  "overflow",
  "transform",
  "filter",
  "backdrop-filter",
  "isolation",
  "will-change",
  "contain",
  "clip-path",
  "mask-image",
  "opacity",
  "position",
  "z-index",
  "border-radius",
];

const windowSize = 12;

function ancestry([fid, properties]: [string, string[]]) {
  const chain: Record<string, string>[] = [];
  let element = document.querySelector<HTMLElement>(`[data-fid="${fid}"]`);
  while (element !== null && element !== document.documentElement) {
    const style = getComputedStyle(element);
    const entry: Record<string, string> = {
      tag: element.tagName,
      cls: String(element.className).slice(0, 120),
    };
    for (const property of properties) {
      entry[property] = style.getPropertyValue(property);
    }
    const rect = element.getBoundingClientRect();
    entry.rect = `${rect.x},${rect.y},${rect.width},${rect.height}`;
    chain.push(entry);
    element = element.parentElement;
  }
  return chain;
}

export async function probeCorners(
  browser: Browser,
  screenDir: string,
  maquetteShot: Buffer,
  appShot: Buffer,
  maquettePage: Page,
  appPage: Page,
): Promise<void> {
  const styles = {
    maquette: await maquettePage.evaluate(ancestry, ["follow-menu", [...probeProperties]]),
    app: await appPage.evaluate(ancestry, ["follow-menu", [...probeProperties]]),
  };
  const page = await browser.newPage();
  try {
    await page.setContent("<!doctype html><canvas></canvas>");
    const pixels = await page.evaluate(
      async ([maquetteSrc, appSrc, size]) => {
        const load = (src: string) =>
          new Promise<HTMLImageElement>((ok, ko) => {
            const image = new Image();
            image.onload = () => ok(image);
            image.onerror = () => ko(new Error("image"));
            image.src = src;
          });
        const [left, right] = await Promise.all([load(maquetteSrc), load(appSrc)]);
        const width = left.width;
        const height = left.height;
        const read = (image: HTMLImageElement) => {
          const canvas = document.createElement("canvas");
          canvas.width = width;
          canvas.height = height;
          const context = canvas.getContext("2d");
          context?.drawImage(image, 0, 0);
          return context?.getImageData(0, 0, width, height).data ?? new Uint8ClampedArray();
        };
        const a = read(left);
        const b = read(right);
        const corners = {
          topLeft: [0, 0],
          topRight: [width - size, 0],
          bottomLeft: [0, height - size],
          bottomRight: [width - size, height - size],
        };
        const result: Record<string, unknown> = { width, height, appWidth: right.width, appHeight: right.height };
        for (const [name, [ox, oy]] of Object.entries(corners)) {
          const cells: unknown[] = [];
          for (let y = oy; y < oy + size; y++) {
            for (let x = ox; x < ox + size; x++) {
              const index = (y * width + x) * 4;
              const same = a[index] === b[index] && a[index + 1] === b[index + 1] && a[index + 2] === b[index + 2] && a[index + 3] === b[index + 3];
              cells.push({
                x,
                y,
                m: [a[index], a[index + 1], a[index + 2], a[index + 3]],
                p: [b[index], b[index + 1], b[index + 2], b[index + 3]],
                same,
              });
            }
          }
          result[name] = cells;
        }
        let differing = 0;
        for (let index = 0; index < a.length; index += 4) {
          if (a[index] !== b[index] || a[index + 1] !== b[index + 1] || a[index + 2] !== b[index + 2]) {
            differing++;
          }
        }
        result.differing = differing;
        return result;
      },
      [`data:image/png;base64,${maquetteShot.toString("base64")}`, `data:image/png;base64,${appShot.toString("base64")}`, windowSize] as const,
    );
    await writeFile(resolve(screenDir, "probe-styles.json"), JSON.stringify(styles, null, 2));
    await writeFile(resolve(screenDir, "probe-corners.json"), JSON.stringify(pixels, null, 1));
  } finally {
    await page.close();
  }
}
