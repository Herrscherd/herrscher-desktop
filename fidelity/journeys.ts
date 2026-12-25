import { isDeepStrictEqual } from "node:util";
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
  await page.evaluate(() =>
    Promise.all(document.getAnimations().map((animation) => animation.finished)),
  );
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
