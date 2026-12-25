import { type Browser, chromium, type Page } from "playwright";

const appOrigin = process.env.FIDELITY_APP_URL ?? "http://localhost:4173";
const stepMs = 10_000;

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
    "la palette ouvre les fichiers modifiés que l'écran Revue ne montre plus",
    async (page) => {
      await open(page, "ModeRevue");
      await page.locator('[data-fid="review-merge"]').waitFor({ state: "visible" });
      await button(page, "Committer tout").waitFor({ state: "detached" });
      await page.keyboard.press("Control+k");
      await page.keyboard.type("fichiers modifiés");
      await page.keyboard.press("Enter");
      await button(page, "Committer tout").waitFor({ state: "visible" });
    },
  ],
  [
    "la boîte de revue ne garde que les PR de la personne sous « Les miennes »",
    async (page) => {
      await open(page, "ModeRevue");
      const inbox = page.locator('[data-fid="review-inbox"]');
      const foreign = inbox.getByText("Synchro du studio Roblox", { exact: true });
      await foreign.waitFor({ state: "visible" });
      await inbox.getByRole("radio", { name: /^Les miennes/ }).check({ force: true });
      await foreign.waitFor({ state: "detached" });
      await inbox
        .getByText("Clippy sur vogt-interface", { exact: true })
        .waitFor({ state: "visible" });
    },
  ],
  [
    "une fenêtre étroite s'ouvre sans anneau de focus, que la touche Tab fait venir",
    async (page) => {
      await page.setViewportSize({ width: 880, height: 800 });
      await open(page, "ModeRevue");
      const ring = page.locator(":focus-visible");
      const ringOnOpening = await ring.count();
      if (ringOnOpening > 0) {
        throw new Error("un élément porte l'anneau sans que le clavier ait servi");
      }
      await page.keyboard.press("Tab");
      await ring.waitFor({ state: "visible" });
    },
  ],
  [
    "la barre de la revue tronque la branche en fenêtre étroite et la donne entière au survol",
    async (page) => {
      await page.setViewportSize({ width: 900, height: 800 });
      await open(page, "ModeRevue");
      const bar = page.locator('[data-fid="review-tabs-bar"]');
      const branch = await bar.getByTitle("feat/protocol-schema", { exact: true }).boundingBox();
      const base = await bar.getByTitle("master", { exact: true }).boundingBox();
      if (branch === null || base === null) {
        throw new Error("la branche ou sa base n'est pas affichée");
      }
      if (branch.width < 40) {
        throw new Error(`la branche n'a que ${branch.width} px`);
      }
      if (branch.x + branch.width > base.x) {
        throw new Error("la branche passe sous sa base");
      }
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
