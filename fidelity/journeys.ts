import { type Browser, chromium, type Page } from "playwright";

const appOrigin = process.env.FIDELITY_APP_URL ?? "http://localhost:4173";
const stepMs = 10_000;
const scrollSettleMs = 300;

type Journey = [name: string, walk: (page: Page) => Promise<void>];

function open(page: Page, fixture: string) {
  return page.goto(`${appOrigin}/?fixture=${fixture}`, { waitUntil: "networkidle" });
}

function button(page: Page, name: string) {
  return page.getByRole("button", { name, exact: true });
}

function sidebar(page: Page) {
  return page.locator('[data-fid="sous-agents-sidebar"]');
}

async function seen(page: Page, text: string) {
  await page.getByText(text, { exact: true }).first().waitFor({ state: "visible" });
}

const journeys: Journey[] = [
  [
    "le fil d'un sous-agent mène à sa lignée, qui ramène dans la session",
    async (page) => {
      await open(page, "SubagentsFil");
      await button(page, "Voir la lignée").click();
      await button(page, "Ramener dans la session").click();
      await page.getByLabel("Message à la session", { exact: true }).waitFor({ state: "visible" });
    },
  ],
  [
    "la recherche déplie la session dont un sous-agent porte le nom cherché",
    async (page) => {
      await open(page, "SubagentsSalon");
      const thread = sidebar(page).getByRole("button", { name: /^inventaire-tui/ });
      await sidebar(page)
        .getByRole("button", { name: /Clippy sur vogt-interface/ })
        .click();
      await thread.waitFor({ state: "detached" });
      await sidebar(page).getByRole("searchbox").fill("inventaire");
      await thread.click();
      await button(page, "Voir la lignée").waitFor({ state: "visible" });
    },
  ],
  [
    "la demande d'un sous-agent dit de qui elle vient dans la session parente",
    async (page) => {
      await open(page, "SubagentsSalon");
      await page.getByRole("button", { name: "conversation", exact: true }).click();
      await seen(page, "Demandée par le sous-agent schema-draft");
    },
  ],
  [
    "la barre latérale nomme le sous-agent qui attend un accord pendant que son parent travaille",
    async (page) => {
      await open(page, "Flotte");
      await sidebar(page)
        .getByRole("button", {
          name: /le sous-agent lecture-studio attend ton accord.*Synchro du studio Roblox/,
        })
        .waitFor({ state: "visible" });
    },
  ],
  [
    "le clavier fait lire l'outil et la commande entière avant de répondre à une demande",
    async (page) => {
      const command = "go test ./core/contracts/... -run Schema";
      const tooltip = page.getByRole("tooltip");
      await page.setViewportSize({ width: 1440, height: 240 });
      await open(page, "Flotte");
      await page.locator('[data-fid="fleet-new"]').focus();
      await page.keyboard.press("Tab");
      await button(page, `Autoriser Bash : ${command}`).and(page.locator(":focus")).waitFor();
      await page.waitForTimeout(scrollSettleMs);
      await tooltip.getByText("Bash", { exact: true }).waitFor({ state: "visible" });
      await tooltip.getByText(command, { exact: true }).waitFor({ state: "visible" });
      await page.keyboard.press("Tab");
      await button(page, `Refuser Bash : ${command}`).and(page.locator(":focus")).waitFor();
      await page.keyboard.press("Escape");
      await tooltip.waitFor({ state: "detached" });
    },
  ],
];

async function failureOf(browser: Browser, walk: Journey[1]): Promise<string | null> {
  const page = await browser.newPage({
    viewport: { width: 1440, height: 900 },
    locale: "fr-FR",
    timezoneId: "UTC",
  });
  page.setDefaultTimeout(stepMs);
  try {
    await walk(page);
    return null;
  } catch (error) {
    return error instanceof Error ? error.message : String(error);
  } finally {
    await page.close();
  }
}

const browser = await chromium.launch();
let failing = 0;
try {
  for (const [name, walk] of journeys) {
    const failure = await failureOf(browser, walk);
    if (failure !== null) {
      failing += 1;
      console.error(`${name}\n  ${failure}`);
    }
  }
} finally {
  await browser.close();
}
console.log(`${journeys.length} parcours, ${failing} en échec`);
process.exitCode = failing === 0 ? 0 : 1;
