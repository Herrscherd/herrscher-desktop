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

async function sending(page: Page, verb: string, label: string) {
  const naming = "--confirm=43501bf516c56bea4fbdc1f4a85d19e855fe9e08";
  await Promise.all([
    page.waitForEvent("console", {
      predicate: (message) => message.text().includes(verb) && message.text().includes(naming),
    }),
    button(page, label).click(),
  ]);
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
    "approuver envoie la tête affichée et montre le refus du démon",
    async (page) => {
      await open(page, "ModeRevue");
      await sending(page, "session pr approve", "Approuver");
      await page.getByText(/session pr approve/).waitFor({ state: "visible" });
    },
  ],
  [
    "une demande de changements refusée garde son texte pour un nouvel envoi",
    async (page) => {
      const request = "Renommer Kind avant la fusion";
      await open(page, "ModeRevue");
      const field = page.getByRole("textbox", { name: "Changements demandés", exact: true });
      await button(page, "Demander des changements").click();
      await field.fill(request);
      await sending(page, "session pr request-changes", "Envoyer la demande");
      await field.waitFor({ state: "detached" });
      await button(page, "Demander des changements").click();
      const kept = await field.inputValue();
      if (kept !== request) {
        throw new Error(`le texte gardé est « ${kept} »`);
      }
    },
  ],
  [
    "la palette ouvre les commits d'une revue de session, qui n'a pas d'onglet pour eux",
    async (page) => {
      await open(page, "ReviewOpen");
      await page.locator('[data-fid="review-footer"]').waitFor({ state: "visible" });
      await page.keyboard.press("Control+k");
      await page.keyboard.type("voir les commits");
      await page.keyboard.press("Enter");
      await page.locator('[data-fid="review-footer"]').waitFor({ state: "detached" });
      await seen(page, "docs(protocole): décrire les champs obligatoires");
      await page.getByRole("radio", { name: /^Changements/ }).check({ force: true });
      await page.locator('[data-fid="review-footer"]').waitFor({ state: "visible" });
    },
  ],
  [
    "l'onglet Commits de la revue s'ouvre au clic, et Fichiers en ramène",
    async (page) => {
      await open(page, "ModeRevue");
      const opened = page.getByText("docs(protocole): décrire les champs obligatoires", {
        exact: true,
      });
      await page.getByRole("tab", { name: "Commits 7", exact: true }).click();
      await opened.waitFor({ state: "visible" });
      await page.getByRole("tab", { name: "Fichiers 4", exact: true }).click();
      await opened.waitFor({ state: "detached" });
    },
  ],
  [
    "un diff en retard sur la pull request ferme les décisions et propose de recharger",
    async (page) => {
      const decisions = ["Approuver", "Demander des changements"];
      const sent: string[] = [];
      page.on("console", (message) => {
        if (/session pr (approve|request-changes|merge)/.test(message.text())) {
          sent.push(message.text());
        }
      });
      await open(page, "ModeRevueTeteAvancee");
      await page
        .locator('[data-fid="review-head-lock"]')
        .getByText(/^Ce diff et la pull request ne sont pas au même commit/)
        .waitFor({ state: "visible" });
      for (const decision of decisions) {
        await button(page, decision).click({ force: true });
      }
      await button(page, "Fusion bloquée, le diff a changé").click({ force: true });
      await button(page, "Recharger").click();
      await button(page, "Recharger").and(page.locator(":enabled")).waitFor({ state: "visible" });
      const asked = await page.getByRole("dialog").count();
      if (sent.length > 0 || asked > 0) {
        throw new Error("une décision est partie sur un diff en retard");
      }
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
