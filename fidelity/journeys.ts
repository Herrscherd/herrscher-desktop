import { type Browser, chromium, type Page } from "playwright";

const appOrigin = process.env.FIDELITY_APP_URL ?? "http://localhost:4173";
const stepMs = 10_000;
const settleMs = 300;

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

async function openSessionAgents(page: Page, session: string) {
  await page.keyboard.press("Control+k");
  await page.getByRole("dialog").getByRole("combobox").fill(session);
  await page
    .getByRole("option", { name: new RegExp(session) })
    .first()
    .click();
  const panel = page.getByRole("complementary", { name: "Détails de la session" });
  await panel.getByRole("button", { name: "Agents", exact: true }).click();
  await panel.getByText("Ramener dans la session").waitFor({ state: "visible" });
}

const narrowWidths = [720, 820, 1100];

async function sessionBarFits(page: Page, fixture: string) {
  for (const width of narrowWidths) {
    await page.setViewportSize({ width, height: 800 });
    await open(page, fixture);
    const bar = page.locator("main > header");
    await bar.getByRole("button", { name: "Plus d’actions", exact: true }).waitFor();
    const overflow = await bar.evaluate((header) => header.scrollWidth - header.clientWidth);
    if (overflow > 0) {
      throw new Error(`${fixture} : la barre dépasse de ${overflow} px à ${width} px de large`);
    }
  }
}

const journeys: Journey[] = [
  [
    "le fil d'un sous-agent mène à sa lignée, qui ramène dans la session",
    async (page) => {
      await open(page, "SubagentsFil");
      await button(page, "inventaire-tui, voir la lignée").click();
      await button(page, "Ramener dans la session").click();
      await page.getByLabel("Message à la session", { exact: true }).waitFor({ state: "visible" });
    },
  ],
  [
    "un sous-agent qui attend un accord peut être arrêté, et le refus du démon se voit",
    async (page) => {
      await open(page, "SubagentsFil");
      await sidebar(page)
        .getByRole("button", { name: /^schema-draft/ })
        .click();
      await button(page, "Arrêter le sous-agent").waitFor({ state: "visible" });
      await button(page, "schema-draft, voir la lignée").click();
      await page
        .getByLabel(/^Agents précédents de « .+ », \d+/)
        .first()
        .waitFor({ state: "visible" });
      await button(page, "Arrêter le sous-agent").first().click();
      await seen(page, "Arrêt refusé");
      await seen(page, "fixture: session interrupt --name=schema-draft");
    },
  ],
  [
    "le panneau d'une session ne propose d'arrêter qu'un sous-agent vivant",
    async (page) => {
      await open(page, "SessionSousAgents");
      await openSessionAgents(page, "schema-draft");
      await button(page, "Arrêter le sous-agent").waitFor({ state: "visible" });
      await openSessionAgents(page, "revue-schema");
      await button(page, "Arrêter le sous-agent").waitFor({ state: "detached" });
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
      await button(page, "inventaire-tui, voir la lignée").waitFor({ state: "visible" });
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
    "avec un fil ouvert à côté, Entrée n'approuve que depuis la conversation qui porte l'accord",
    async (page) => {
      await open(page, "SubagentsFil");
      const answered = page.getByText(/fixture: approve/);
      const request = page.getByLabel("Approbation demandée", { exact: true });
      await request.waitFor({ state: "visible" });
      await page.keyboard.press("Enter");
      await page.getByRole("log", { name: "inventaire-tui" }).focus();
      await page.keyboard.press("Enter");
      await page.waitForTimeout(settleMs);
      if ((await answered.count()) > 0) {
        throw new Error("Entrée a répondu à l'accord hors de sa conversation");
      }
      await request.getByText("go test ./core/contracts/... -run Schema").click();
      await page.keyboard.press("Enter");
      await answered.first().waitFor({ state: "visible" });
    },
  ],
  [
    "un message refusé par un seul des agents visés se renvoie à lui seul ou s'abandonne",
    async (page) => {
      await open(page, "SubagentsSalon");
      const composer = page.getByLabel(/^Écrire dans #coulisses/);
      await composer.fill("@schema-draft @inventaire-tui relisez");
      await composer.press("Enter");
      const unserved = page.getByText("Le message n’est pas parti vers inventaire-tui.");
      await unserved.waitFor({ state: "visible" });
      if ((await composer.inputValue()) !== "") {
        throw new Error("le message déjà reçu par un agent est revenu au brouillon");
      }
      await button(page, "Renvoyer").click();
      await button(page, "Abandonner").click();
      await unserved.waitFor({ state: "detached" });
    },
  ],
  [
    "la barre d'une session tient dans une fenêtre étroite",
    (page) => sessionBarFits(page, "EtatEnCours"),
  ],
  [
    "la barre d'une session qui a des sous-agents tient dans une fenêtre étroite",
    (page) => sessionBarFits(page, "SessionSousAgents"),
  ],
  [
    "un réglage de la nouvelle session annonce son nom et sa valeur en français",
    async (page) => {
      await open(page, "NouvelleSessionBranche");
      await button(page, "suivre sur : passerelles par défaut").waitFor();
      await page.getByRole("button", { name: /^Approbations : / }).waitFor();
    },
  ],
  [
    "un filtre des images annonce son nom et sa valeur en français",
    async (page) => {
      await open(page, "ModeImages");
      await page.getByRole("button", { name: /^trié par : / }).waitFor();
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
      await page.waitForTimeout(settleMs);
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
