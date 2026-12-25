import { type Browser, chromium } from "playwright";
import { createServer } from "vite";

const appOrigin = process.env.FIDELITY_APP_URL ?? "http://localhost:4173";
const pagesAtOnce = 6;
const quietMs = 800;
const longestMs = 20_000;

async function screenNames(): Promise<string[]> {
  const server = await createServer({ server: { middlewareMode: true }, appType: "custom" });
  try {
    const { fixtureScreens } = await server.ssrLoadModule("/src/fixture/screens.ts");
    return Object.keys(fixtureScreens);
  } finally {
    await server.close();
  }
}

async function complaintsOf(browser: Browser, name: string): Promise<string[]> {
  const page = await browser.newPage({
    viewport: { width: 1440, height: 900 },
    locale: "fr-FR",
    timezoneId: "UTC",
  });
  const complaints = new Set<string>();
  let lastNoise = performance.now();
  const note = (text: string) => {
    lastNoise = performance.now();
    complaints.add(text);
  };
  page.on("pageerror", (error) => note(error.message));
  page.on("console", (message) => {
    if (message.type() === "error") {
      note(message.text());
    }
  });
  try {
    await page.goto(`${appOrigin}/?fixture=${name}`, { waitUntil: "networkidle" });
    const opened = performance.now();
    lastNoise = opened;
    while (performance.now() - lastNoise < quietMs && performance.now() - opened < longestMs) {
      await page.waitForTimeout(100);
    }
    if ((await page.locator("#root > *").count()) === 0) {
      complaints.add("écran vide");
    }
    if ((await page.locator("[aria-current]:focus-visible").count()) > 0) {
      complaints.add("anneau de focus à l'ouverture sans clavier");
    }
    return [...complaints];
  } finally {
    await page.close();
  }
}

const names = await screenNames();
const browser = await chromium.launch();
let failing = 0;
try {
  for (let start = 0; start < names.length; start += pagesAtOnce) {
    const batch = names.slice(start, start + pagesAtOnce);
    const found = await Promise.all(batch.map((name) => complaintsOf(browser, name)));
    for (const [index, complaints] of found.entries()) {
      if (complaints.length > 0) {
        failing += 1;
        console.error(`${batch[index]}\n  ${complaints.join("\n  ")}`);
      }
    }
  }
} finally {
  await browser.close();
}
console.log(`${names.length} écrans de démonstration, ${failing} sans toutes leurs réponses`);
process.exitCode = failing === 0 && names.length > 0 ? 0 : 1;
