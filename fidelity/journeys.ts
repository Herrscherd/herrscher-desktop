import { isDeepStrictEqual } from "node:util";
import { type Browser, chromium, type Page } from "playwright";
import { animationsEnded } from "./settle.ts";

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

async function sends(page: Page, act: () => Promise<void>, ...parts: string[]) {
  const sent = page.waitForEvent("console", {
    predicate: (message) => parts.every((part) => message.text().includes(part)),
  });
  await Promise.all([sent, act()]);
}

function picker(page: Page) {
  return page.locator('[data-fid="surface-popover"]');
}

function followMenu(page: Page) {
  return page.locator('[data-fid="follow-menu"]');
}

const newSessionParts = {
  menu: '[data-fid="branch-popover"]',
  "pied du menu": '[data-fid="branch-foot"]',
  "bouton de branche": '[aria-haspopup="dialog"][aria-expanded="true"]',
  "champ du message": "textarea",
  "carte des issues": '[data-fid="issue-card"]',
  "carte des skills": '[data-fid="skill-card"]',
};

type PartName = keyof typeof newSessionParts;
type PartBoxes = Record<PartName, { x: number; y: number; width: number; height: number }>;

async function partBoxes(page: Page): Promise<PartBoxes> {
  await animationsEnded(page);
  const measured = await Promise.all(
    Object.entries(newSessionParts).map(async ([name, selector]) => {
      const box = await page.locator(selector).boundingBox();
      if (box === null) {
        throw new Error(`${name} : absent de l'écran`);
      }
      return [name, box];
    }),
  );
  return Object.fromEntries(measured);
}

async function openLoadingBranches(page: Page, held: string): Promise<PartBoxes> {
  await open(page, `NouvelleSessionBranche&held=${held}`);
  await page.locator('[data-fid="branch-message"]').waitFor({ state: "visible" });
  await page.locator('[data-fid="issue-card"]').getByRole("status").waitFor({ state: "visible" });
  return partBoxes(page);
}

async function releaseReplies(page: Page): Promise<PartBoxes> {
  await page.evaluate(() => window.dispatchEvent(new Event("fixture-release")));
  await page.locator('[data-fid="branch-fix/state-legacy"]').waitFor({ state: "visible" });
  await page.locator('[data-fid="issue-277"]').waitFor({ state: "visible" });
  return partBoxes(page);
}

function assertUnmoved(before: PartBoxes, after: PartBoxes) {
  const moved = Object.keys(newSessionParts).filter(
    (name) => !isDeepStrictEqual(before[name as PartName], after[name as PartName]),
  );
  if (moved.length > 0) {
    const detail = moved.map(
      (name) =>
        `${name} : ${JSON.stringify(before[name as PartName])} puis ${JSON.stringify(after[name as PartName])}`,
    );
    throw new Error(`déplacé à l'arrivée des réponses\n  ${detail.join("\n  ")}`);
  }
}

function assertAttached({ menu, "bouton de branche": trigger }: PartBoxes) {
  if (Math.abs(menu.x - trigger.x) > 2) {
    throw new Error(`le menu est à ${menu.x} px, son bouton à ${trigger.x} px`);
  }
}

async function openSessionAgents(page: Page, session: string) {
  await page.keyboard.press("Control+k");
  await page.getByRole("dialog").getByRole("combobox").fill(session);
  await page
    .getByRole("option", { name: new RegExp(session) })
    .first()
    .click();
  const panel = page.getByRole("complementary", { name: "Détails de la session" });
  await panel.getByRole("radio", { name: "Agents", exact: true }).click();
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
    "le menu des branches et les cartes gardent leur place quand les réponses arrivent",
    async (page) => {
      const loading = await openLoadingBranches(page, "worktree,forge,skill");
      assertUnmoved(loading, await releaseReplies(page));
    },
  ],
  [
    "le menu des branches reste sous son bouton quand le nom du projet change de largeur",
    async (page) => {
      const loading = await openLoadingBranches(page, "project,worktree,forge,skill");
      const loaded = await releaseReplies(page);
      if (loading["bouton de branche"].x === loaded["bouton de branche"].x) {
        throw new Error("le bouton de projet n'a pas changé de largeur");
      }
      assertAttached(loading);
      assertAttached(loaded);
    },
  ],
  [
    "le menu ne propose de créer une branche que si le démon l'annonce",
    async (page) => {
      const doors = page.getByText(/^(Créer |#277 propose)/).filter({ visible: true });
      await open(page, "NouvelleSessionBranche");
      await page.locator('[data-fid="branch-fix/state-legacy"]').waitFor({ state: "visible" });
      if ((await doors.count()) !== 2) {
        throw new Error(`${await doors.count()} portes de création au lieu de 2`);
      }
      await open(page, "NouvelleSessionBrancheNonAnnoncee");
      await page.locator('[data-fid="issue-277"]').waitFor({ state: "visible" });
      await page.locator('[data-fid="branch-foot-choose"]').waitFor({ state: "visible" });
      if ((await doors.count()) !== 0) {
        throw new Error(`proposé sans annonce : ${(await doors.allTextContents()).join(", ")}`);
      }
    },
  ],
  [
    "choisir une issue puis une skill garde la consigne déjà écrite",
    async (page) => {
      await open(page, "NouvelleSessionBranche");
      const message = page.locator("textarea");
      const typed = (await message.inputValue()).trimEnd();
      await page.locator('[data-fid="issue-277"]').click();
      await page.locator('[data-fid="skill-card"]').getByRole("button").first().click();
      const [first, ...starts] = (await message.inputValue()).split("\n\n");
      if (first !== typed || starts.length !== 2) {
        throw new Error(`consigne après les deux choix : ${await message.inputValue()}`);
      }
    },
  ],
  [
    "choisir deux fois la même issue ne l'écrit qu'une fois dans la consigne",
    async (page) => {
      await open(page, "NouvelleSessionBranche");
      const issue = page.locator('[data-fid="issue-277"]');
      await issue.click();
      const once = await page.locator("textarea").inputValue();
      await issue.click();
      const twice = await page.locator("textarea").inputValue();
      if (once !== twice) {
        throw new Error(`consigne après le second choix : ${twice}`);
      }
    },
  ],
  [
    "changer de projet garde la branche tapée et retire celle que l'issue proposait",
    async (page) => {
      const change = async (from: string, to: string) => {
        await button(page, from).click();
        await page.getByRole("option", { name: to }).click();
      };
      await open(page, "NouvelleSessionBranche");
      await button(page, "#277 propose fix/277-etat-legacy").click();
      const proposed = page.getByRole("button", { name: /fix\/277-etat-legacy/ });
      await proposed.waitFor({ state: "visible" });
      await change("Herrscherd/herrscher", "neublox");
      await proposed.waitFor({ state: "detached" });
      await change("neublox", "herrscher");
      await button(page, "origin/master").click();
      await page.getByRole("combobox").fill("fix/tapee");
      await page.getByText("Créer fix/tapee").waitFor({ state: "visible" });
      await page.keyboard.press("Enter");
      const typed = page.getByRole("button", { name: /fix\/tapee/ });
      await typed.waitFor({ state: "visible" });
      await change("Herrscherd/herrscher", "neublox");
      await typed.waitFor({ state: "visible" });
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
      await button(page, "suivre sur : app, Discord #state").waitFor();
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
    "le refus du choix par défaut se lit dans le menu de l'agent et part à la réouverture",
    async (page) => {
      const menu = button(page, "Plus d’actions");
      const refusal = page.getByRole("alert").getByText(/fixture: agent /);
      await open(page, "AgentProfil");
      await menu.click();
      await button(page, "Choisir par défaut").click();
      await refusal.waitFor({ state: "visible" });
      await menu.click();
      await menu.click();
      await button(page, "Choisir par défaut").waitFor({ state: "visible" });
      if ((await refusal.count()) > 0) {
        throw new Error("le refus précédent est resté dans le menu");
      }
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
  [
    "le sélecteur d'apps cherche une app, l'ajoute au rail et ouvre la création d'une app",
    async (page) => {
      await open(page, "SurfacePicker");
      const search = picker(page).getByRole("searchbox", { name: "Chercher une app", exact: true });
      await search.fill("lin");
      await picker(page).getByText("Notion", { exact: true }).waitFor({ state: "detached" });
      await sends(
        page,
        () => button(page, "Ajouter Linear au rail").click(),
        "fixture: ui prefs set",
        '"hidden":["notion","discord","browser"]',
      );
      await search.fill("introuvable");
      await seen(page, "Aucune app ne correspond.");
      await sends(
        page,
        () => picker(page).getByRole("button", { name: "Créer une app", exact: true }).click(),
        "fixture: session create",
      );
      await picker(page).waitFor({ state: "detached" });
    },
  ],
  [
    "le sélecteur d'apps se ferme avec Échap et se rouvre depuis le rail",
    async (page) => {
      await open(page, "SurfacePicker");
      await picker(page).getByRole("searchbox").focus();
      await page.keyboard.press("Escape");
      await picker(page).waitFor({ state: "detached" });
      await page.locator("#rail-surfaces").click();
      await picker(page).waitFor({ state: "visible" });
    },
  ],
  [
    "le bouton d'en-tête annonce le sélecteur ouvert et le champ de recherche montre son focus",
    async (page) => {
      await open(page, "SurfacePicker");
      await page.keyboard.press("Escape");
      await picker(page).waitFor({ state: "detached" });
      const opener = page.getByRole("button", { name: "Ouvrir une surface", exact: true });
      await opener.and(page.locator('[aria-expanded="false"]')).focus();
      await page.keyboard.press("Enter");
      await opener.and(page.locator('[aria-expanded="true"]')).waitFor();
      const search = picker(page).getByRole("searchbox");
      await search.and(page.locator(":focus")).waitFor();
      const ring = await search.evaluate(
        (field) => getComputedStyle(field.closest("label") ?? field).outlineStyle,
      );
      if (ring !== "solid") {
        throw new Error(`anneau de focus du champ : ${ring}`);
      }
    },
  ],
  [
    "le menu « Suivre » coupe une passerelle et en branche une autre dans le mode choisi",
    async (page) => {
      await open(page, "SessionSuivre");
      const gateway = (name: string) =>
        page.locator(`[data-fid="follow-gateway-${name}"]`).getByRole("switch");
      await sends(
        page,
        () => gateway("discord").click(),
        "fixture: session unfollow --name=hr-286 --gateway=discord",
      );
      await followMenu(page).getByRole("radio", { name: "Transférer", exact: true }).click();
      await sends(
        page,
        () => gateway("telegram").click(),
        "fixture: session follow --name=hr-286 --gateway=telegram --mode=transfer --level=agreements",
      );
    },
  ],
  [
    "le menu « Suivre » copie la commande, demande un lien de téléphone et mène aux passerelles",
    async (page) => {
      await page.context().grantPermissions(["clipboard-read", "clipboard-write"]);
      await open(page, "SessionSuivre");
      await button(page, "Copier la commande").click();
      await seen(page, "Commande copiée");
      const copied = await page.evaluate(() => navigator.clipboard.readText());
      if (copied !== "herrscher attach hr-286") {
        throw new Error(`commande copiée : ${copied}`);
      }
      await followMenu(page).getByRole("button", { name: "Lien", exact: true }).click();
      await seen(page, "fixture: device pair --name=Téléphone --platform=phone");
      await followMenu(page).getByRole("button", { name: "Configurer", exact: true }).click();
      await page
        .getByRole("heading", { name: "Passerelles" })
        .first()
        .waitFor({ state: "visible" });
    },
  ],
  [
    "vider un montant de Conversation rend la main au réglage par défaut",
    async (page) => {
      await open(page, "ReglagesExecution");
      await button(page, "Conversation").click();
      const amount = page.getByRole("textbox", { name: "Compactage automatique", exact: true });
      await amount.fill("");
      await sends(page, () => amount.blur(), "fixture: config unset", "compactAt");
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
