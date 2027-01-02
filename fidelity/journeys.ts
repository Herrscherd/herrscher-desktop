import { isDeepStrictEqual } from "node:util";
import { type Browser, chromium, type Locator, type Page } from "playwright";
import { animationsEnded } from "./settle.ts";

const appOrigin = process.env.FIDELITY_APP_URL ?? "http://localhost:4173";
const stepMs = 10_000;
const settleMs = 300;
const promptMs = 1500;
const reviewRefreshMs = 30_000;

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

async function decides(page: Page, verb: string, label: string) {
  const shownHead = "--confirm=43501bf516c56bea4fbdc1f4a85d19e855fe9e08";
  await sends(page, () => button(page, label).click(), verb, shownHead);
}

function picker(page: Page) {
  return page.locator('[data-fid="surface-popover"]');
}

function surfaceMenu(page: Page) {
  return page.getByRole("dialog", { name: "Ouvrir une surface", exact: true });
}

function surfacePanel(page: Page) {
  return page.locator('[data-fid="surface-panel"]');
}

async function terminalTop(page: Page) {
  const box = await page.getByRole("tablist", { name: "Terminaux" }).boundingBox();
  return box?.y ?? null;
}

async function surfaceTabIs(page: Page, name: string) {
  await surfacePanel(page).getByRole("tab", { name, exact: true, selected: true }).waitFor();
}

function followMenu(page: Page) {
  return page.locator('[data-fid="follow-menu"]');
}

function movePanel(page: Page) {
  return page.locator('[data-fid="move-panel"]');
}

function mentionPanel(page: Page) {
  return page.locator('[data-fid="mention-panel"]');
}

function filePanel(page: Page) {
  return page.locator('[data-fid="file-panel"]');
}

function message(page: Page) {
  return page.locator("textarea[aria-autocomplete]");
}

async function holds(page: Page, expected: string) {
  await page.waitForFunction(
    (text) =>
      document.querySelector<HTMLTextAreaElement>("textarea[aria-autocomplete]")?.value === text,
    expected,
  );
}

function soulMode(page: Page, name: string) {
  return page
    .getByRole("group", { name: "Mode de l’âme", exact: true })
    .getByRole("radio", { name, exact: true });
}

function plannedCommand(page: Page, ...parts: string[]) {
  return page.waitForFunction(
    (expected) => {
      const line = document.querySelector('[role="dialog"] [title^="herrscher "]');
      return expected.every((part) => line?.getAttribute("title")?.includes(part));
    },
    parts,
    { timeout: stepMs },
  );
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

async function refreshReviewWithNextReplies(page: Page) {
  await page.evaluate(() => window.dispatchEvent(new Event("fixture-release")));
  await page.clock.fastForward(reviewRefreshMs);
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

async function rowsKeepApart(page: Page, rows: string) {
  await page.locator(rows).last().waitFor({ state: "attached" });
  const overlaps = await page.locator(rows).evaluateAll((all) => {
    const boxes = all
      .map((row) => ({
        label: row.textContent?.trim().slice(0, 30),
        box: row.getBoundingClientRect(),
      }))
      .filter(({ box }) => box.width > 0);
    return boxes.flatMap((one, index) =>
      boxes
        .slice(index + 1)
        .filter(
          (other) =>
            Math.min(one.box.right, other.box.right) - Math.max(one.box.left, other.box.left) > 1 &&
            Math.min(one.box.bottom, other.box.bottom) - Math.max(one.box.top, other.box.top) > 1,
        )
        .map((other) => `${one.label} / ${other.label}`),
    );
  });
  if (overlaps.length > 0) {
    throw new Error(`se chevauchent : ${overlaps.join(" | ")}`);
  }
}

const settingsNarrowWidths = [360, 520, 720, 900];

async function settingsPageFits(page: Page, fixture: string, prefix: string, ...areas: string[]) {
  const roots = [`[data-fid^="${prefix}"]`, ...areas];
  for (const width of settingsNarrowWidths) {
    await page.setViewportSize({ width, height: 900 });
    await open(page, fixture);
    await page.locator(`[data-fid^="${prefix}"]`).last().waitFor({ state: "visible" });
    const spilled = await page.evaluate((selectors) => {
      const root = document.documentElement;
      const scrollsAside = (part: Element) =>
        part.closest("table") !== null || getComputedStyle(part).overflowX === "auto";
      const shortened = (part: Element) => {
        const titled = part.closest("[title]");
        return titled !== null && getComputedStyle(titled).textOverflow === "ellipsis";
      };
      const cards = [
        ...document.querySelectorAll(selectors.map((root) => `${root}, ${root} *`).join(", ")),
      ];
      return [
        ...(root.scrollWidth > root.clientWidth ? ["la page"] : []),
        ...cards
          .filter((card) => !scrollsAside(card) && !shortened(card))
          .filter((card) => {
            const box = card.getBoundingClientRect();
            const clipped = card.scrollWidth > card.clientWidth + 1 && card.clientWidth > 0;
            return clipped || box.right > root.clientWidth + 0.5;
          })
          .map((card) => card.closest("[data-fid]")?.getAttribute("data-fid")),
      ];
    }, roots);
    if (spilled.length > 0) {
      throw new Error(`à ${width} px de large, dépassent : ${spilled.join(", ")}`);
    }
  }
}

const mcpListArea = 'div:has(> [data-fid="mcp-filter"])';

function sentCommands(page: Page, verb: string): string[] {
  const lines: string[] = [];
  page.on("console", (message) => {
    if (message.text().includes(verb)) {
      lines.push(message.text());
    }
  });
  return lines;
}

async function tableShows(table: Locator, branches: string[]) {
  const rows = table.locator("tbody tr");
  for (const [index, branch] of branches.entries()) {
    await rows.nth(index).getByText(branch, { exact: true }).waitFor({ state: "visible" });
  }
  if ((await rows.count()) !== branches.length) {
    throw new Error(`${await rows.count()} lignes au lieu de ${branches.length}`);
  }
}

function dialog(page: Page) {
  return page.getByRole("dialog");
}

function sendsComment(page: Page) {
  return dialog(page).getByRole("button", { name: "Commenter", exact: true });
}

async function selects(page: Page, label: string, value: string) {
  await page.getByLabel(label, { exact: true }).selectOption(value);
}

async function picksHostAction(page: Page, host: string, action: string) {
  await button(page, `Actions de ${host}`).click();
  await button(page, action).click();
}

async function runsFromPalette(page: Page, words: string) {
  await page.keyboard.press("Control+k");
  await page.keyboard.type(words);
  await page.keyboard.press("Enter");
}

async function redetectCloses(page: Page) {
  await dialog(page).getByRole("button", { name: "Redétecter", exact: true }).click();
  await dialog(page).waitFor({ state: "detached" });
}

async function chooseForAccount(page: Page, index: number, action: string) {
  await button(page, "Actions du compte").nth(index).click();
  await page.getByRole("button", { name: action, exact: true }).click();
}

async function launchesWith(page: Page, ...flags: string[]) {
  await button(page, "Lancer la session").click();
  const refused = page.getByText(/fixture: session create/).first();
  await refused.waitFor({ state: "visible" });
  const command = (await refused.textContent()) ?? "";
  const missing = flags.filter((flag) => !command.includes(flag));
  if (missing.length > 0) {
    throw new Error(`${missing.join(", ")} absent de ${command}`);
  }
}

function notifications(page: Page) {
  return page.getByRole("dialog", { name: "Notifications", exact: true });
}

function palette(page: Page) {
  return page.getByRole("dialog", { name: "Palette de commandes", exact: true });
}

function paletteField(page: Page) {
  return palette(page).getByRole("combobox");
}

function paletteOption(page: Page, name: RegExp) {
  return palette(page).getByRole("option", { name });
}

async function draftKeeps(page: Page, prompt: string) {
  await palette(page).waitFor({ state: "detached" });
  const field = page.locator("textarea").first();
  await field.waitFor({ state: "visible" });
  const written = await field.inputValue();
  if (written !== prompt) {
    throw new Error(`la consigne est « ${written} » au lieu de « ${prompt} »`);
  }
}

function composer(page: Page) {
  return page.getByLabel("Message à la session", { exact: true });
}

function release(page: Page) {
  return page.evaluate(() => window.dispatchEvent(new Event("fixture-release")));
}

const waitingText = "Ajoute aussi un test qui casse si un client relit legacy.status_v1";

async function waitingLineGone(page: Page) {
  await button(page, "Modifier").waitFor({ state: "detached" });
}

const heldText = "Garde approval.request tel quel, change seulement le nom du champ";
const awaitingLink = "En attente du lien avec le daemon.";

function lostBanner(page: Page) {
  return page.locator('[data-fid="daemon-lost"]');
}

function heldLine(page: Page) {
  return page.locator('[data-fid="held-message"]');
}

async function cutLink(page: Page) {
  await page.evaluate(() => window.dispatchEvent(new Event("fixture-cut")));
  await lostBanner(page).waitFor({ state: "visible" });
}

function retryOnceBack(page: Page) {
  return lostBanner(page).evaluate((banner) => {
    window.dispatchEvent(new Event("fixture-restore"));
    for (const action of banner.querySelectorAll("button")) {
      if (action.textContent?.trim() === "Réessayer") {
        action.click();
      }
    }
  });
}

function mendLink(page: Page) {
  return page.evaluate(() => window.dispatchEvent(new Event("fixture-restore")));
}

async function openThenCut(page: Page) {
  await open(page, "EtatHorsLigneCoupure");
  await button(page, "Réessayer").waitFor({ state: "detached" });
  await cutLink(page);
}

async function holdMessage(page: Page, text: string) {
  await composer(page).fill(text);
  await composer(page).press("Enter");
  await heldLine(page).getByText(text, { exact: true }).waitFor({ state: "visible" });
  await writtenIs(page, "");
}

async function writtenIs(page: Page, expected: string) {
  const written = await composer(page).inputValue();
  if (written !== expected) {
    throw new Error(`le composeur contient ${JSON.stringify(written)}`);
  }
}

async function awaitsLink(target: Locator) {
  await target.first().waitFor({ state: "visible" });
  if (!(await target.first().isDisabled())) {
    throw new Error(`${target} reste actif sans daemon`);
  }
  const reason = await target
    .first()
    .evaluate((element) => element.closest("[title]")?.getAttribute("title"));
  if (reason !== awaitingLink) {
    throw new Error(`${target} a pour raison ${JSON.stringify(reason)}`);
  }
}

async function keepsInView(page: Page, name: string) {
  const width = page.viewportSize()?.width ?? 0;
  const box = await button(page, name).boundingBox();
  if (box === null || box.x < 0 || box.x + box.width > width) {
    throw new Error(`${name} sort d'une fenêtre de ${width} px`);
  }
}

const raiseLabel = "Relever à $10 et reprendre";
const switchLabel = "Reprendre sur Codex";
const stopLabel = "Arrêter ici";

function capCard(page: Page, title = "Plafond de la session atteint") {
  return page.getByRole("group", { name: title, exact: true });
}

async function keepsWhole(text: Locator) {
  await text.waitFor({ state: "visible" });
  const cut = await text.evaluate((element) => {
    let box: Element | null = element;
    while (box !== null && getComputedStyle(box).display === "inline") {
      box = box.parentElement;
    }
    return box === null || box.scrollWidth > box.clientWidth;
  });
  if (cut) {
    throw new Error(`${text} est coupé`);
  }
}

async function neverOffers(page: Page, name: RegExp) {
  const card = capCard(page);
  await card.waitFor({ state: "visible" });
  if ((await card.getByRole("button", { name }).count()) > 0) {
    throw new Error(`${name} est proposé`);
  }
}

const journeys: Journey[] = [
  [
    "relever le plafond reprend le tour arrêté",
    async (page) => {
      await open(page, "EtatErreurReleve");
      await capCard(page).waitFor({ state: "visible" });
      await release(page);
      await sends(
        page,
        () => button(page, raiseLabel).click(),
        "session send",
        "--text=Reprends le tour là où il s’est arrêté.",
      );
      await capCard(page).waitFor({ state: "detached" });
      await page.getByText("$5.00 sur $5", { exact: true }).waitFor({ state: "detached" });
    },
  ],
  [
    "un brouillon écrit sur une session arrêtée part à la place de la consigne de reprise",
    async (page) => {
      await open(page, "EtatErreurReleve");
      await composer(page).fill("Corrige d’abord le test");
      await release(page);
      await sends(
        page,
        () => button(page, raiseLabel).click(),
        "session send",
        "--text=Corrige d’abord le test",
      );
    },
  ],
  [
    "changer de moteur sans lever le plafond dit que la session reste arrêtée",
    async (page) => {
      await open(page, "EtatErreurEncoreArretee");
      await button(page, switchLabel).click();
      await seen(page, "Session passée sur Codex. Elle reste arrêtée : le plafond n’a pas changé.");
      await button(page, switchLabel).waitFor({ state: "detached" });
      await button(page, raiseLabel).waitFor({ state: "visible" });
    },
  ],
  [
    "aucun changement de moteur sans commande qui reprend ni moteur de rechange",
    async (page) => {
      for (const fixture of ["EtatErreurSansBascule", "EtatErreurSansMoteur"]) {
        await open(page, fixture);
        await button(page, raiseLabel).waitFor({ state: "visible" });
        await neverOffers(page, /^Reprendre sur/);
      }
    },
  ],
  [
    "un plafond de jetons ne montre aucun montant ni relèvement",
    async (page) => {
      await open(page, "EtatErreurJetons");
      const card = capCard(page, "Plafond de jetons de la session atteint");
      await card.getByRole("button", { name: stopLabel, exact: true }).waitFor();
      const shown = (await card.textContent()) ?? "";
      if (shown.includes("$") || shown.includes("Relever")) {
        throw new Error(`la carte montre ${JSON.stringify(shown)}`);
      }
    },
  ],
  [
    "un refus du daemon sur une session arrêtée s'affiche et garde la carte",
    async (page) => {
      await open(page, "EtatErreur");
      for (const [label, command, title] of [
        [raiseLabel, "session set-budget", "Relèvement du plafond refusé"],
        [switchLabel, "session switch", "Changement de moteur refusé"],
        [stopLabel, "session archive", "Arrêt de la session refusé"],
      ] as const) {
        await sends(page, () => button(page, label).click(), command, "--name=hr-286");
        await seen(page, title);
        await button(page, label).and(page.locator(":enabled")).waitFor({ state: "visible" });
      }
    },
  ],
  [
    "sans daemon, chaque bouton de la carte attend le lien",
    async (page) => {
      await open(page, "EtatErreurCoupure");
      await button(page, switchLabel).waitFor({ state: "visible" });
      await cutLink(page);
      for (const label of [raiseLabel, switchLabel, stopLabel]) {
        await awaitsLink(button(page, label));
      }
    },
  ],
  [
    "une fenêtre de 360 px garde la carte d'arrêt et la barre dans la vue",
    async (page) => {
      await sessionBarFits(page, "EtatErreur");
      await page.setViewportSize({ width: 360, height: 800 });
      await open(page, "EtatErreur");
      for (const name of [raiseLabel, switchLabel, stopLabel, "Envoyer"]) {
        await keepsInView(page, name);
      }
      await keepsWhole(page.getByText("Tests du schéma, 2 échecs sur 20", { exact: true }));
      await keepsWhole(page.getByText(/^Anthropic a répondu 529/));
      await keepsWhole(
        page.getByText("arrêtés avec le tour, reprennent avec lui", { exact: true }),
      );
    },
  ],
  [
    "une fenêtre de 360 px garde les actions du tour en cours et de la coupure dans la vue",
    async (page) => {
      await page.setViewportSize({ width: 360, height: 800 });
      await open(page, "EtatEnCours");
      for (const name of ["Révoquer", "Modifier", "Envoyer maintenant", "Interrompre le tour"]) {
        await keepsInView(page, name);
      }
      await openThenCut(page);
      for (const name of ["Diagnostic", "Réessayer", "Envoyer"]) {
        await keepsInView(page, name);
      }
    },
  ],
  [
    "le daemon coupé en pleine session laisse la conversation, la liste et le panneau lisibles",
    async (page) => {
      await openThenCut(page);
      await page.locator('[data-fid="list-frozen"]').waitFor({ state: "visible" });
      await page.locator('[data-fid="panel-frozen"]').waitFor({ state: "visible" });
      await seen(page, "Historique des conversations");
      await seen(page, "Claude Code, Personnel");
      await awaitsLink(
        page
          .locator('[data-fid="sous-agents-sidebar"]')
          .getByRole("button", { name: /Historique des conversations/ }),
      );
      await awaitsLink(button(page, "Changer d’hôte, actuel : local"));
      await composer(page).fill("encore lisible");
    },
  ],
  [
    "les secondes du bandeau avancent sans que son annonce change",
    async (page) => {
      await openThenCut(page);
      const announced = await lostBanner(page).getByRole("alert").textContent();
      const shown = (await lostBanner(page).textContent()) ?? "";
      await page.waitForFunction(
        (before) => document.querySelector('[data-fid="daemon-lost"]')?.textContent !== before,
        shown,
      );
      const later = (await lostBanner(page).textContent()) ?? "";
      if (!/depuis \d+\ss/.test(later)) {
        throw new Error(`le bandeau dit ${JSON.stringify(later)}`);
      }
      if ((await lostBanner(page).getByRole("alert").textContent()) !== announced) {
        throw new Error("l'annonce a changé");
      }
    },
  ],
  [
    "un message retenu puis retiré revient au-dessus du brouillon et ne part pas",
    async (page) => {
      const sent = sentCommands(page, "session send");
      await openThenCut(page);
      await holdMessage(page, "à ne pas envoyer");
      await composer(page).fill("mon brouillon");
      await heldLine(page).getByRole("button", { name: "Retirer", exact: true }).click();
      await heldLine(page).waitFor({ state: "detached" });
      await writtenIs(page, "à ne pas envoyer\nmon brouillon");
      await retryOnceBack(page);
      await lostBanner(page).waitFor({ state: "detached" });
      await page.waitForTimeout(settleMs);
      if (sent.length > 0) {
        throw new Error(`le message retiré est parti : ${sent.join(" ; ")}`);
      }
    },
  ],
  [
    "un message retenu part au retour du daemon, sans revenir dans le composeur",
    async (page) => {
      await openThenCut(page);
      await holdMessage(page, heldText);
      await mendLink(page);
      await lostBanner(page).waitFor({ state: "detached" });
      await heldLine(page).waitFor({ state: "detached" });
      await page.waitForTimeout(settleMs);
      await writtenIs(page, "");
      await page.getByText("Envoi refusé").waitFor({ state: "detached" });
    },
  ],
  [
    "un message retenu que le daemon refuse n'est envoyé qu'une fois et revient dans le composeur",
    async (page) => {
      const sent = sentCommands(page, "session send");
      await openThenCut(page);
      await holdMessage(page, "refusé au retour");
      await retryOnceBack(page);
      await seen(page, "Envoi refusé");
      await writtenIs(page, "refusé au retour");
      await cutLink(page);
      await retryOnceBack(page);
      await lostBanner(page).waitFor({ state: "detached" });
      await page.waitForTimeout(settleMs);
      if (sent.length !== 1) {
        throw new Error(`${sent.length} envois au lieu d'un`);
      }
    },
  ],
  [
    "Réessayer garde le bandeau tant que le daemon manque et le retire dès qu'il répond",
    async (page) => {
      await openThenCut(page);
      await button(page, "Réessayer").click();
      await lostBanner(page)
        .getByText(/Nouvel essai dans [34]\s/)
        .waitFor({ state: "visible" });
      await retryOnceBack(page);
      await lostBanner(page).waitFor({ state: "detached", timeout: promptMs });
      await page.locator('[data-fid="list-frozen"]').waitFor({ state: "detached" });
      await page.locator('[data-fid="panel-frozen"]').waitFor({ state: "detached" });
    },
  ],
  [
    "Diagnostic déplie puis replie l'échec rapporté",
    async (page) => {
      await openThenCut(page);
      await button(page, "Diagnostic").click();
      await seen(page, "connect ECONNREFUSED 127.0.0.1:7717");
      await button(page, "Diagnostic").click();
      await page.getByText("connect ECONNREFUSED 127.0.0.1:7717").waitFor({ state: "detached" });
    },
  ],
  [
    "une nouvelle session se prépare sans daemon mais ne se lance pas",
    async (page) => {
      await openThenCut(page);
      await button(page, "Nouvelle session").first().click();
      const launch = page.locator(
        'button[title="En attente du lien avec le daemon."][data-variant="send"]',
      );
      await awaitsLink(launch);
    },
  ],
  [
    "Modifier rend le message en attente au composeur, au-dessus du brouillon",
    async (page) => {
      await open(page, "EtatEnCoursAccepte");
      await composer(page).fill("mon brouillon");
      await release(page);
      await button(page, "Modifier").click();
      await waitingLineGone(page);
      const written = await composer(page).inputValue();
      if (written !== `${waitingText}\nmon brouillon`) {
        throw new Error(`le composeur contient ${JSON.stringify(written)}`);
      }
    },
  ],
  [
    "Envoyer maintenant fait partir le message en attente",
    async (page) => {
      await open(page, "EtatEnCoursAccepte");
      await release(page);
      await button(page, "Envoyer maintenant").click();
      await waitingLineGone(page);
    },
  ],
  [
    "Révoquer retire l'autorisation accordée",
    async (page) => {
      await open(page, "EtatEnCoursAccepte");
      await release(page);
      await button(page, "Révoquer").click();
      await button(page, "Révoquer").waitFor({ state: "detached" });
      await seen(page, "Autorisé");
    },
  ],
  [
    "un refus de Modifier, Envoyer maintenant ou Révoquer s'affiche et ne change rien",
    async (page) => {
      await open(page, "EtatEnCours");
      for (const [label, command, title] of [
        ["Modifier", "queue drop", "Modification refusée"],
        ["Envoyer maintenant", "queue now", "Envoi immédiat refusé"],
        ["Révoquer", "approve rule", "Révocation refusée"],
      ] as const) {
        await sends(page, () => button(page, label).click(), command);
        await seen(page, title);
        await button(page, label).waitFor({ state: "visible" });
      }
    },
  ],
  [
    "Ctrl Entrée envoie avant les messages en attente, Entrée les suit",
    async (page) => {
      await open(page, "EtatEnCours");
      await composer(page).fill("tout de suite");
      await sends(page, () => composer(page).press("Control+Enter"), "session send", "--now=true");
      await seen(page, "Envoi refusé");
      const plain = page.waitForEvent("console", {
        predicate: (message) => message.text().includes("session send"),
      });
      await composer(page).press("Enter");
      const sent = (await plain).text();
      if (sent.includes("--now")) {
        throw new Error(`Entrée a envoyé ${sent}`);
      }
    },
  ],
  [
    "sans la commande du daemon, ni Envoyer maintenant ni Ctrl Entrée ne sont proposés",
    async (page) => {
      await open(page, "EtatEnCoursSansCommande");
      await button(page, "Modifier").waitFor({ state: "visible" });
      if ((await button(page, "Envoyer maintenant").count()) > 0) {
        throw new Error("Envoyer maintenant est proposé sans commande");
      }
      if ((await page.getByText("l’envoie tout de suite").count()) > 0) {
        throw new Error("Ctrl Entrée est proposé sans option");
      }
    },
  ],
  [
    "la palette suit la session sur Telegram, ou la lui transfère",
    async (page) => {
      const command = ["session follow", "--name=hr-286", "--gateway=telegram"];
      await open(page, "Palette");
      await sends(
        page,
        () => paletteOption(page, /^Suivre sur Telegram/).click(),
        ...command,
        "--mode=mirror",
        "--level=agreements",
      );
      await palette(page).waitFor({ state: "detached" });
      await open(page, "Palette");
      await sends(
        page,
        () => paletteOption(page, /^Transférer vers Telegram/).click(),
        ...command,
        "--mode=transfer",
      );
    },
  ],
  [
    "la palette ouvre les réglages de la passerelle trouvée par ses mots",
    async (page) => {
      await open(page, "Palette");
      await paletteOption(page, /^Passerelles, Telegram/).click();
      await palette(page).waitFor({ state: "detached" });
      await page
        .getByRole("heading", { name: "Passerelles", exact: true })
        .first()
        .waitFor({ state: "visible" });
    },
  ],
  [
    "Tab limite la palette aux actions, un second Tab ramène tout",
    async (page) => {
      await open(page, "Palette");
      const settings = paletteOption(page, /^Passerelles, Telegram/);
      await settings.waitFor({ state: "visible" });
      await paletteField(page).press("Tab");
      await settings.waitFor({ state: "detached" });
      await paletteOption(page, /^Suivre sur Telegram/).waitFor({ state: "visible" });
      await paletteField(page).press("Tab");
      await settings.waitFor({ state: "visible" });
    },
  ],
  [
    "une skill choisie après / ouvre une session prête à l'appeler",
    async (page) => {
      await open(page, "Palette");
      await paletteField(page).fill("/pr");
      await paletteOption(page, /^pr-job/).click();
      await draftKeeps(page, "/pr-job ");
    },
  ],
  [
    "une issue choisie après # ouvre une session qui la nomme, sur sa branche",
    async (page) => {
      await open(page, "Palette");
      await paletteField(page).fill("#277");
      await paletteOption(page, /Fin du legacy dans le fichier d’état/).click();
      await draftKeeps(page, "#277 Fin du legacy dans le fichier d’état");
      await launchesWith(page, "277-etat-legacy");
    },
  ],
  [
    "une demande d'accord se tranche depuis les notifications",
    async (page) => {
      for (const [label, answer] of [
        ["Autoriser", "approve allow"],
        ["Refuser", "approve deny"],
      ] as const) {
        await open(page, "Notifications");
        const act = notifications(page).getByRole("button", { name: label, exact: true });
        await sends(page, () => act.click(), answer, "approbation-roblox");
      }
    },
  ],
  [
    "une CI rouge se renvoie à l'agent avec le nom du test, et devient lue",
    async (page) => {
      await open(page, "Notifications");
      const row = notifications(page).getByRole("article", {
        name: "CI rouge sur #286",
        exact: true,
      });
      const act = row.getByRole("button", { name: "Renvoyer à l’agent", exact: true });
      await sends(page, () => act.click(), "session send", "TestSchemaLegacy");
    },
  ],
  [
    "Tout marquer comme lu vide le compteur sans vider la liste",
    async (page) => {
      await open(page, "Notifications");
      const panel = notifications(page);
      await panel
        .getByRole("radio", { name: "À traiter 2", exact: true })
        .waitFor({ state: "visible" });
      await panel.getByRole("button", { name: "Tout marquer comme lu", exact: true }).click();
      await panel
        .getByRole("radio", { name: "À traiter", exact: true })
        .waitFor({ state: "visible" });
      await panel.getByText("CI rouge sur #286", { exact: true }).waitFor({ state: "visible" });
    },
  ],
  [
    "les filtres des notifications gardent les échecs, ou les PR",
    async (page) => {
      await open(page, "Notifications");
      const panel = notifications(page);
      const killed = panel.getByText("Process tué par le plafond, non relancé", { exact: true });
      const merged = panel.getByText("PR #284 fusionnée", { exact: true });
      await panel.getByRole("radio", { name: "Échecs", exact: true }).click();
      await merged.waitFor({ state: "detached" });
      await killed.waitFor({ state: "visible" });
      await panel.getByRole("radio", { name: "PR", exact: true }).click();
      await killed.waitFor({ state: "detached" });
      await merged.waitFor({ state: "visible" });
    },
  ],
  [
    "Ne pas déranger se règle au pied des notifications et part au daemon",
    async (page) => {
      await open(page, "Notifications");
      const quiet = notifications(page).getByRole("switch", {
        name: "Ne pas déranger",
        exact: true,
      });
      await sends(page, () => quiet.click(), "approve quiet --from=22:00 --to=08:00");
    },
  ],
  [
    "le log d'une CI rouge ouvre les checks, une skill à valider ouvre la mémoire",
    async (page) => {
      await open(page, "Notifications");
      await notifications(page).getByRole("button", { name: "Voir le log", exact: true }).click();
      await page
        .getByRole("radio", { name: "Checks", exact: true, checked: true })
        .waitFor({ state: "visible" });
      await notifications(page).waitFor({ state: "detached" });
      await open(page, "Notifications");
      await button(page, "Skill apprise à valider").click();
      await page
        .getByRole("heading", { name: "Mémoire", exact: true })
        .waitFor({ state: "visible" });
    },
  ],
  [
    "l'annonce d'un tour ouvre la revue de sa session et se ferme",
    async (page) => {
      await open(page, "Notifications");
      const review = button(page, "Revoir");
      await sends(page, () => review.click(), "session changes --name=migration-etat-daemon");
      await review.waitFor({ state: "detached" });
    },
  ],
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
    "l'agent choisi dans son menu est celui de la session lancée",
    async (page) => {
      await open(page, "NouvelleSessionAgent");
      await page.getByRole("option", { name: /^Rin/ }).click();
      await page.locator('[data-fid="agent-popover"]').waitFor({ state: "hidden" });
      await button(page, "Agent : Rin").waitFor({ state: "visible" });
      await launchesWith(page, "--agent=Rin");
    },
  ],
  [
    "le menu des modèles se parcourt par provider et se cherche dans tous",
    async (page) => {
      await open(page, "NouvelleSessionModele");
      const menu = page.locator('[data-fid="model-popover"]');
      await menu.getByRole("button", { name: /^Codex/ }).click();
      await menu.getByText("Aucun modèle annoncé par Codex.").waitFor({ state: "visible" });
      await menu.getByRole("option").first().waitFor({ state: "detached" });
      await menu.getByRole("combobox").fill("haiku");
      await menu.getByRole("option", { name: /^Haiku 5\.5/ }).waitFor({ state: "visible" });
      await page.keyboard.press("Enter");
      await menu.waitFor({ state: "hidden" });
      await launchesWith(page, "--model=claude-haiku-5-5");
    },
  ],
  [
    "l'effort et le compte choisis dans le menu des modèles partent avec la session",
    async (page) => {
      await open(page, "NouvelleSessionModele");
      const menu = page.locator('[data-fid="model-popover"]');
      await menu.getByRole("radio", { name: "max", exact: true }).click();
      await menu.getByRole("button", { name: /VSK Studio/ }).click();
      await page.keyboard.press("Escape");
      await launchesWith(page, "--effort=max", "VSK Studio");
    },
  ],
  [
    "ajouter un provider ouvre ses réglages et garde tout le formulaire déjà rempli",
    async (page) => {
      await open(page, "NouvelleSessionVide");
      const typed = "Garde ce formulaire pendant l'ajout";
      await button(page, "Choisis un projet").click();
      await page.getByRole("option", { name: /^herrscher/ }).click();
      await button(page, "origin/master").click();
      await page.locator('[data-fid="branch-fix/state-legacy"]').click();
      await button(page, "Agent : Sans agent").click();
      await page.getByRole("option", { name: /^Rin/ }).click();
      await page.locator("textarea").fill(typed);
      const menu = page.locator('[data-fid="model-popover"]');
      await button(page, "Modèle : Modèle par défaut").click();
      await menu.getByRole("option", { name: /^Sonnet 5\.5/ }).click();
      await button(page, "Modèle : Sonnet 5.5").click();
      await menu.getByRole("radio", { name: "max", exact: true }).click();
      await menu.getByRole("button", { name: /VSK Studio/ }).click();
      await button(page, "Ajouter un provider").click();
      await page.getByRole("heading", { name: "Providers" }).first().waitFor({ state: "visible" });
      await button(page, "Retour aux sessions").click();
      const kept = await page.locator("textarea").inputValue();
      if (kept !== typed) {
        throw new Error(`consigne au retour : ${kept}`);
      }
      await button(page, "Agent : Rin").waitFor({ state: "visible" });
      await launchesWith(
        page,
        "--project=herrscher",
        "fix/state-legacy",
        "--agent=Rin",
        "--model=claude-sonnet-5-5",
        "--effort=max",
        "VSK Studio",
      );
    },
  ],
  [
    "la consigne montre ses références jusqu'à la première frappe, qui s'écrit à la fin",
    async (page) => {
      await open(page, "NouvelleSession");
      const message = page.locator("textarea");
      const typed = await message.inputValue();
      const preview = page.locator("textarea + [aria-hidden]");
      await preview.waitFor({ state: "visible" });
      await page.keyboard.press("Shift");
      await preview.waitFor({ state: "visible" });
      await page.keyboard.press("x");
      await preview.waitFor({ state: "hidden" });
      if ((await message.inputValue()) !== `${typed}x`) {
        throw new Error(`consigne après la frappe : ${await message.inputValue()}`);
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
    "le bouton du rail annonce le sélecteur ouvert et le champ de recherche montre son focus",
    async (page) => {
      await open(page, "SurfacePicker");
      await page.keyboard.press("Escape");
      await picker(page).waitFor({ state: "detached" });
      const opener = page.locator("#rail-surfaces");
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
    "le bouton d'en-tête ouvre le menu des surfaces, Échap le ferme et rend le focus",
    async (page) => {
      await open(page, "MainHote");
      await page.keyboard.press("Escape");
      const opener = page.locator('[aria-controls="surface-menu"]');
      await opener.click();
      await surfaceMenu(page).getByRole("listbox").and(page.locator(":focus")).waitFor();
      await page.keyboard.press("Escape");
      await surfaceMenu(page).waitFor({ state: "detached" });
      await opener.and(page.locator(":focus")).waitFor();
    },
  ],
  [
    "le raccourci ouvre le menu, une lettre ouvre sa surface à côté de la conversation",
    async (page) => {
      await open(page, "SessionSuivre");
      await page.keyboard.press("Escape");
      await page.keyboard.press("Control+Shift+O");
      await surfaceMenu(page).waitFor();
      await page.keyboard.press("d");
      await surfaceMenu(page).waitFor({ state: "detached" });
      await surfaceTabIs(page, "Diff");
      await button(page, "Ouvrir la revue").waitFor();
    },
  ],
  [
    "une surface que rien ne sert reste au menu, désactivée, avec sa raison",
    async (page) => {
      await open(page, "SessionSuivre");
      await page.keyboard.press("Escape");
      await page.keyboard.press("Control+Shift+O");
      const row = surfaceMenu(page).locator('[data-fid="surface-row-browser"]');
      await row.getByText("pas encore servi par le démon", { exact: true }).waitFor();
      await row.and(page.locator('[disabled], [aria-disabled="true"]')).waitFor();
      await page.keyboard.press("b");
      await surfaceMenu(page).waitFor({ state: "visible" });
      if ((await surfacePanel(page).count()) !== 0) {
        throw new Error("une surface indisponible s'est ouverte");
      }
    },
  ],
  [
    "les flèches et Entrée ouvrent à côté, Maj Entrée ouvre en plein écran puis Échap réduit",
    async (page) => {
      await open(page, "MainSurfaces");
      await page.keyboard.press("ArrowDown");
      await page.keyboard.press("Enter");
      await surfacePanel(page)
        .getByRole("tab", { name: /^go test/, selected: true })
        .waitFor();
      await page.keyboard.press("Control+Shift+O");
      await surfaceMenu(page).waitFor();
      await page.keyboard.press("Shift+Enter");
      await surfaceTabIs(page, "Navigateur");
      await button(page, "Remettre à côté de la conversation").waitFor();
      await page.keyboard.press("Escape");
      await button(page, "Remettre à côté de la conversation").waitFor({ state: "detached" });
      await surfaceTabIs(page, "Navigateur");
    },
  ],
  [
    "la discussion annexe ouvre une nouvelle session dans le même projet",
    async (page) => {
      await open(page, "MainSurfaces");
      await page.keyboard.press("s");
      await page.locator('[data-fid="branch-pill"], textarea').first().waitFor();
      await surfaceMenu(page).waitFor({ state: "detached" });
      await seen(page, "Nouvelle session");
    },
  ],
  [
    "le navigateur piloté rend la main et recharge, la commande non servie reste désactivée",
    async (page) => {
      await open(page, "MainPanneaux");
      await sends(
        page,
        () => button(page, "Reprendre la main").click(),
        "fixture: session browser release --name=hr-286",
      );
      await sends(
        page,
        () => button(page, "Recharger").click(),
        "fixture: session browser reload --name=hr-286",
      );
      if (!(await surfacePanel(page).getByRole("button", { name: "Suivant" }).isDisabled())) {
        throw new Error("« Suivant » devrait être désactivé");
      }
    },
  ],
  [
    "le terminal change d'onglet et en ouvre un nouveau",
    async (page) => {
      await open(page, "MainPanneaux");
      await surfacePanel(page).getByRole("tab", { name: /^vite/ }).click();
      await seen(page, "VITE v8.0.0  ready in 312 ms");
      await sends(
        page,
        () => button(page, "Nouveau terminal").click(),
        "fixture: session terminal open --name=hr-286",
      );
    },
  ],
  [
    "le panneau montre la PR, garde ses onglets et se ferme sur le panneau de la session",
    async (page) => {
      await open(page, "MainPanneaux");
      const dockTop = await terminalTop(page);
      await surfacePanel(page).getByRole("tab", { name: "#286", exact: true }).click();
      await surfaceTabIs(page, "#286");
      if ((await terminalTop(page)) !== dockTop) {
        throw new Error("changer d'onglet déplace le terminal");
      }
      await surfacePanel(page).getByRole("button", { name: "Fermer le panneau" }).click();
      await surfacePanel(page).waitFor({ state: "detached" });
      await page.getByRole("radio", { name: "Git", exact: true }).waitFor();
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
  [
    "la palette ouvre les fichiers modifiés que l'écran Revue ne montre plus",
    async (page) => {
      await open(page, "ModeRevue");
      await page.locator('[data-fid="review-merge"]').waitFor({ state: "visible" });
      const files = page.getByRole("listbox", { name: "Fichiers modifiés", exact: true });
      await files.waitFor({ state: "detached" });
      await runsFromPalette(page, "fichiers modifiés");
      await files.waitFor({ state: "visible" });
    },
  ],
  [
    "C commente la première ligne ajoutée, et un refus du démon garde le texte",
    async (page) => {
      await open(page, "ChangementsPr");
      await page.locator('[data-fid="review-footer"]').waitFor({ state: "visible" });
      await page.keyboard.press("c");
      const body = dialog(page).getByRole("textbox", { name: "Commentaire", exact: true });
      await page.keyboard.type("Garde le sentinel");
      await sends(
        page,
        () => sendsComment(page).click(),
        "session pr comment-line --name=hr-286",
        "--path=core/contracts/schema.go",
        "--line=44",
        "--body=Garde le sentinel",
      );
      await dialog(page)
        .getByText(/session pr comment-line/)
        .waitFor({ state: "visible" });
      const kept = await body.inputValue();
      if (kept !== "Garde le sentinel") {
        throw new Error(`le commentaire gardé est « ${kept} »`);
      }
    },
  ],
  [
    "le panneau Fichiers liste les chemins que le démon donne à session files",
    async (page) => {
      await open(page, "MainFichiers");
      await seen(page, "core/contracts/schema_test.go");
      await seen(page, "docs/protocol.md");
    },
  ],
  [
    "C sur une session sans PR envoie session comment add, et un refus garde le texte",
    async (page) => {
      await open(page, "ChangementsSansPr");
      await page.locator('[data-fid="review-footer"]').waitFor({ state: "visible" });
      await page.keyboard.press("c");
      const body = dialog(page).getByRole("textbox", { name: "Commentaire", exact: true });
      await page.keyboard.type("Garde le sentinel");
      await sends(
        page,
        () => sendsComment(page).click(),
        "session comment add --name=hr-286",
        "--path=core/contracts/schema.go",
        "--line=44",
        "--body=Garde le sentinel",
      );
      await dialog(page)
        .getByText(/session comment add/)
        .waitFor({ state: "visible" });
      const kept = await body.inputValue();
      if (kept !== "Garde le sentinel") {
        throw new Error(`le commentaire gardé est « ${kept} »`);
      }
    },
  ],
  [
    "le numéro d'une ligne ouvre son commentaire, et une ligne hors du diff ne part pas",
    async (page) => {
      await open(page, "Changements");
      await button(page, "Commenter la ligne 97").click();
      const line = dialog(page).getByRole("textbox", { name: "Ligne", exact: true });
      const opened = await line.inputValue();
      if (opened !== "97") {
        throw new Error(`le commentaire s'ouvre sur la ligne « ${opened} »`);
      }
      await dialog(page).getByRole("textbox", { name: "Commentaire", exact: true }).fill("Ici");
      await sendsComment(page).and(page.locator(":enabled")).waitFor({ state: "visible" });
      await line.fill("4000");
      await seen(page, "Cette ligne n’est pas dans le diff affiché.");
      await sendsComment(page).and(page.locator(":disabled")).waitFor({ state: "visible" });
    },
  ],
  [
    "en fenêtre étroite, la liste des fichiers prend la place du diff puis la lui rend",
    async (page) => {
      await page.setViewportSize({ width: 360, height: 800 });
      await open(page, "Changements");
      await button(page, "Afficher les fichiers").click();
      await button(page, "Vu").waitFor({ state: "detached" });
      await page.getByRole("option", { name: /session\.go/ }).click();
      await page
        .getByText("core/contracts/session.go", { exact: true })
        .waitFor({ state: "visible" });
      await button(page, "Vu").waitFor({ state: "visible" });
      await page.getByRole("option").first().waitFor({ state: "detached" });
    },
  ],
  [
    "J et K changent de fichier, et Vu marque celui qui est affiché",
    async (page) => {
      await open(page, "Changements");
      const shown = (path: string) => page.getByText(path, { exact: true });
      await shown("core/contracts/schema.go").waitFor({ state: "visible" });
      await page.keyboard.press("j");
      await shown("core/contracts/schema_test.go").waitFor({ state: "visible" });
      await button(page, "Vu").click();
      await page
        .getByRole("option", { name: /schema_test\.go/ })
        .getByRole("img", { name: "Vu" })
        .waitFor({ state: "visible" });
      await page.keyboard.press("k");
      await shown("core/contracts/schema.go").waitFor({ state: "visible" });
      await button(page, "Vu").and(page.locator('[aria-pressed="false"]')).waitFor();
    },
  ],
  [
    "les deux vues du diff et « Tout déplier » changent ce qui est affiché",
    async (page) => {
      await open(page, "Changements");
      const pressed = (name: string) => button(page, name).and(page.locator("[aria-pressed=true]"));
      await pressed("Vue unifiée").waitFor({ state: "visible" });
      await button(page, "Vue côte à côte").click();
      await pressed("Vue côte à côte").waitFor({ state: "visible" });
      await button(page, "Tout déplier").click();
      await button(page, "Replier").waitFor({ state: "visible" });
    },
  ],
  [
    "« Ouvrir » demande au démon la place du fichier affiché",
    async (page) => {
      await open(page, "Changements");
      await sends(
        page,
        () => button(page, "Ouvrir").click(),
        "session pr file --name=hr-286",
        "--path=core/contracts/schema.go",
      );
    },
  ],
  [
    "Répondre et Résoudre partent sur le fil affiché dans le diff",
    async (page) => {
      await open(page, "ChangementsPr");
      await button(page, "Répondre").click();
      await page.getByRole("textbox", { name: "Réponse", exact: true }).fill("Fait");
      await sends(page, () => button(page, "Envoyer").click(), "session pr reply", "--body=Fait");
      await sends(page, () => button(page, "Résoudre").click(), "session pr resolve", "--thread=");
    },
  ],
  [
    "annuler un fichier demande confirmation avant de partir",
    async (page) => {
      const sent: string[] = [];
      page.on("console", (line) => sent.push(line.text()));
      await open(page, "Changements");
      await button(page, "Annuler un fichier").click();
      await button(page, "Garder").click();
      await button(page, "Annuler un fichier").click();
      if (sent.some((line) => line.includes("session revert"))) {
        throw new Error("le fichier est annulé avant la confirmation");
      }
      await sends(
        page,
        () => button(page, "Annuler définitivement").click(),
        "session revert --name=hr-286",
        "--path=core/contracts/schema.go",
      );
    },
  ],
  [
    "Renvoyer à l'agent envoie la remarque ouverte et sa place",
    async (page) => {
      await open(page, "Changements");
      await sends(
        page,
        () => page.locator('[data-fid="review-send-agent"]').click(),
        "core/contracts/schema.go:52",
        "Garde le sentinel derrière",
      );
    },
  ],
  [
    "Ctrl+Entrée ouvre la PR sous le titre donné",
    async (page) => {
      await open(page, "Changements");
      await page.locator('[data-fid="review-footer"]').waitFor({ state: "visible" });
      await page.keyboard.press("Control+Enter");
      await dialog(page).getByRole("textbox").fill("Inventaire du protocole");
      await sends(
        page,
        () => dialog(page).getByRole("button", { name: "Ouvrir la PR", exact: true }).click(),
        "session pr open --name=hr-286",
        "--title=Inventaire du protocole",
      );
    },
  ],
  [
    "la palette committe et pousse la session depuis ses changements",
    async (page) => {
      await open(page, "Changements");
      await page.locator('[data-fid="review-footer"]').waitFor({ state: "visible" });
      await runsFromPalette(page, "committer et pousser");
      await button(page, "Commit").click();
      await dialog(page).getByRole("textbox").fill("feat: inventaire");
      await sends(
        page,
        () => button(page, "Committer tout").click(),
        "session commit --name=hr-286",
        "--message=feat: inventaire",
      );
    },
  ],
  [
    "Revue dans le rail mène aux PR, et Sessions reste le mode des changements",
    async (page) => {
      await open(page, "Changements");
      const rail = page.getByRole("navigation").first();
      await rail.locator('[aria-current="page"][aria-label^="Sessions"]').waitFor();
      await rail.getByRole("button", { name: /^Revue/ }).click();
      await page.locator('[data-fid="review-inbox"]').waitFor({ state: "visible" });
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
      await decides(page, "session pr approve", "Approuver");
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
      await decides(page, "session pr request-changes", "Envoyer la demande");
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
      await open(page, "Changements");
      await page.locator('[data-fid="review-footer"]').waitFor({ state: "visible" });
      await runsFromPalette(page, "voir les commits");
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
    "un diff remplacé pendant la rédaction verrouille la demande et garde son texte",
    async (page) => {
      const request = "Renommer Kind avant la fusion";
      const sent: string[] = [];
      page.on("console", (message) => {
        if (message.text().includes("session pr request-changes")) {
          sent.push(message.text());
        }
      });
      await page.clock.install();
      await open(page, "ModeRevueDiffRemplace");
      const field = page.getByRole("textbox", { name: "Changements demandés", exact: true });
      const send = button(page, "Envoyer la demande");
      await button(page, "Demander des changements").click();
      await field.fill(request);
      await refreshReviewWithNextReplies(page);
      await page
        .getByRole("dialog")
        .getByRole("status")
        .filter({ hasText: /^Le diff a changé pendant que tu écrivais/ })
        .waitFor({ state: "visible" });
      await send.click({ force: true });
      if (sent.length > 0 || (await field.inputValue()) !== request) {
        throw new Error("la demande est partie, ou son texte est perdu");
      }
      await button(page, "Annuler").click();
      await button(page, "Demander des changements").click();
      await sends(
        page,
        () => send.click(),
        "session pr request-changes",
        "--confirm=9e9c77d8f05393e469d0aa6d2e6122d15d5413a9",
        request,
      );
    },
  ],
  [
    "la confirmation de fusion ne passe pas à une autre pull request du même commit",
    async (page) => {
      await page.clock.install();
      await open(page, "ModeRevuePullRequestRemplacee");
      await button(page, "Fusionner la PR").click();
      await button(page, "Confirmer la fusion").waitFor({ state: "visible" });
      await refreshReviewWithNextReplies(page);
      await page
        .getByText(/^#291 /)
        .first()
        .waitFor({ state: "visible" });
      await button(page, "Fusionner la PR").waitFor({ state: "visible" });
      await button(page, "Confirmer la fusion").waitFor({ state: "detached" });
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
  [
    "changer d'hôte vérifie d'abord, puis déplace vers l'hôte choisi",
    async (page) => {
      const sent: string[] = [];
      page.on("console", (line) => sent.push(line.text()));
      await open(page, "MainHote");
      await seen(page, "Claude Code installé, compte Personnel disponible");
      if (sent.some((line) => line.includes("session move") && !line.includes("--check"))) {
        throw new Error("la session part avant la confirmation");
      }
      const confirm = movePanel(page).getByRole("button", { name: "Déplacer", exact: true });
      await sends(page, () => confirm.click(), "session move", "--host=build1", "--wait");
    },
  ],
  [
    "le panneau de déplacement ouvert depuis la colonne de droite reste dans la fenêtre",
    async (page) => {
      await open(page, "MainHote");
      const panel = movePanel(page);
      await page.keyboard.press("Escape");
      await panel.waitFor({ state: "detached" });
      await page
        .getByRole("button", { name: /^Changer d’hôte/ })
        .last()
        .click();
      await panel.waitFor({ state: "visible" });
      await seen(page, "Claude Code installé, compte Personnel disponible");
      await animationsEnded(page);
      const box = await panel.boundingBox();
      if (box === null || box.x < 0 || box.y < 0) {
        throw new Error("le panneau n'est pas entièrement visible");
      }
      if (box.x + box.width > 1440 || box.y + box.height > 900) {
        throw new Error("le panneau sort de la fenêtre");
      }
    },
  ],
  [
    "un hôte qui refuse la session dit pourquoi et ne laisse pas déplacer",
    async (page) => {
      await open(page, "MainHote");
      const panel = movePanel(page);
      await panel.getByRole("option", { name: /runner-eu/ }).click();
      await seen(page, "Déplacer vers runner-eu");
      await seen(page, "runner-eu ne répond pas.");
      const confirm = panel.getByRole("button", { name: "Déplacer", exact: true });
      if (await confirm.isEnabled()) {
        throw new Error("un déplacement refusé reste possible");
      }
    },
  ],
  [
    "une mention se choisit au clavier, sans envoyer le message",
    async (page) => {
      await open(page, "MainMention");
      const panel = mentionPanel(page);
      await page.locator('[data-fid="mention-286"][aria-selected="true"]').waitFor();
      await page.keyboard.press("ArrowDown");
      await page.locator('[data-fid="mention-284"][aria-selected="true"]').waitFor();
      await page.keyboard.press("Enter");
      await panel.waitFor({ state: "detached" });
      await holds(page, "#97 est terminé ou pas ? Et la PR #284 ");
      await page.keyboard.type("#zzz");
      await seen(page, "Aucune issue ni pull request ne correspond.");
      await page.keyboard.press("Escape");
      await panel.waitFor({ state: "detached" });
    },
  ],
  [
    "un @ ouvre les fichiers de la session, la suite filtre et Entrée insère le chemin",
    async (page) => {
      await open(page, "MainMention");
      await message(page).fill("@");
      await filePanel(page).waitFor({ state: "visible" });
      await page.locator('[data-fid="file-0"]').waitFor();
      await page.keyboard.type("sch");
      await seen(page, "core/contracts/schema.go");
      await page.locator('[data-fid="file-1"]').waitFor({ state: "detached" });
      await page.keyboard.press("Enter");
      await filePanel(page).waitFor({ state: "detached" });
      await holds(page, "@core/contracts/schema.go ");
    },
  ],
  [
    "un @ se choisit à la souris, la saisie continue après lui",
    async (page) => {
      await open(page, "MainMention");
      await message(page).fill("@");
      await page.locator('[data-fid="file-2"]').hover();
      await page.locator('[data-fid="file-2"]').click();
      await filePanel(page).waitFor({ state: "detached" });
      await page.keyboard.type("merci");
      await holds(page, "@docs/protocol.md merci");
    },
  ],
  [
    "un @ sans fichier le dit et ne propose aucune ligne à choisir",
    async (page) => {
      await open(page, "MainMention");
      await message(page).fill("@zzz");
      await seen(page, "Aucun fichier ne correspond.");
      await page.locator('[data-fid="file-0"]').waitFor({ state: "detached" });
      await holds(page, "@zzz");
    },
  ],
  [
    "Échap referme le menu @ et la suite tapée ne le rouvre pas, un nouveau @ oui",
    async (page) => {
      await open(page, "MainMention");
      await message(page).fill("@");
      await filePanel(page).waitFor({ state: "visible" });
      await page.keyboard.press("Escape");
      await filePanel(page).waitFor({ state: "detached" });
      await page.keyboard.type("s");
      await holds(page, "@s");
      await filePanel(page).waitFor({ state: "detached" });
      await page.keyboard.type(" @");
      await filePanel(page).waitFor({ state: "visible" });
    },
  ],
  [
    "# et @ dans le même message ouvrent chacun leur menu, un seul à la fois",
    async (page) => {
      await open(page, "MainMention");
      await message(page).fill("@sch");
      await page.locator('[data-fid="file-0"]').waitFor();
      await page.keyboard.press("Enter");
      await holds(page, "@core/contracts/schema.go ");
      await page.keyboard.type("#zzz");
      await mentionPanel(page).waitFor({ state: "visible" });
      await filePanel(page).waitFor({ state: "detached" });
      await seen(page, "Aucune issue ni pull request ne correspond.");
    },
  ],
  [
    "une mention se choisit à la souris et la saisie continue après elle",
    async (page) => {
      await open(page, "MainMention");
      await page.locator('[data-fid="mention-283"]').hover();
      await page
        .locator('[data-fid="mention-title"]')
        .getByText("Notifications groupées par session")
        .waitFor();
      await page.locator('[data-fid="mention-283"]').click();
      await mentionPanel(page).waitFor({ state: "detached" });
      await page.keyboard.type("merci");
      await holds(page, "#97 est terminé ou pas ? Et la PR #283 merci");
    },
  ],
  [
    "une mention vise un autre dépôt, tapée ou atteinte par Tab",
    async (page) => {
      await open(page, "MainMention");
      await message(page).fill("voir neublox#1");
      await page.locator('[data-fid="mention-12"]').click();
      await holds(page, "voir neublox#12 ");
      await message(page).fill("#");
      await page.locator('[data-fid="mention-286"]').waitFor();
      await page.keyboard.press("Tab");
      await holds(page, "neublox#");
      await page.locator('[data-fid="mention-12"]').waitFor();
    },
  ],
  [
    "Échap referme les mentions sans toucher au message ni à l'accord en attente",
    async (page) => {
      await open(page, "MainMention");
      await mentionPanel(page).waitFor({ state: "visible" });
      await page.keyboard.press("Escape");
      await mentionPanel(page).waitFor({ state: "detached" });
      await holds(page, "#97 est terminé ou pas ? Et la PR #28");
      await button(page, "Refuser").waitFor({ state: "visible" });
    },
  ],
  [
    "la page Providers tient dans une fenêtre étroite",
    (page) => settingsPageFits(page, "ReglagesProviders", "provider-"),
  ],
  [
    "la page Bots tient dans une fenêtre étroite",
    (page) => settingsPageFits(page, "ReglagesBots", "bot-"),
  ],
  [
    "choisir un bot dans la liste montre ses réglages, et chaque choix part au daemon",
    async (page) => {
      await open(page, "ReglagesBots");
      await seen(page, "@herrscher sur Discord");
      await sends(
        page,
        () => button(page, "messages privés").click(),
        "bot set --name=Herrscher --gateway=discord --answers-to=mentions,replies,private",
      );
      await button(page, "@neublox_help").click();
      await seen(page, "@neublox_help sur Telegram");
      await sends(
        page,
        () => button(page, "lire le code").click(),
        "bot set --name=Neublox --gateway=telegram --can=code",
      );
    },
  ],
  [
    "une limite illisible se dit sous le champ et ne part pas, une limite lisible part",
    async (page) => {
      await open(page, "ReglagesBots");
      const daily = page.getByLabel("Dépense par jour en dollars", { exact: true });
      const sent = sentCommands(page, "bot set");
      await daily.fill("rien");
      await daily.blur();
      await seen(page, "Écris un montant en dollars, plus grand que zéro.");
      if (sent.length > 0) {
        throw new Error(`une limite illisible est partie : ${sent.join(", ")}`);
      }
      await daily.fill("4,5");
      await sends(page, () => daily.blur(), "bot set", "--gateway=discord", "--daily=4.5");
    },
  ],
  [
    "le compte, la persona et la pause d'un bot partent au daemon",
    async (page) => {
      await open(page, "ReglagesBots");
      await sends(
        page,
        async () => {
          await page
            .getByLabel("Modèle et compte", { exact: true })
            .selectOption({ label: "Sonnet 5.5 · Personnel" });
        },
        "agent set-account",
        "Personnel",
      );
      const persona = page.getByLabel("Persona", { exact: true });
      await persona.fill("Bref et direct");
      await sends(page, () => persona.blur(), "agent set-soul", "Bref et direct");
      await button(page, "Actions de @herrscher").click();
      await sends(
        page,
        () => button(page, "Mettre en pause").click(),
        "bot set --name=Herrscher --gateway=discord --active=off",
      );
      await seen(page, "@herrscher n’a pas changé d’état.");
    },
  ],
  [
    "le duo choisit son relecteur et son moment",
    async (page) => {
      await open(page, "ReglagesBots");
      await sends(
        page,
        () => page.getByRole("radio", { name: "Chaque tour", exact: true }).click(),
        "bot duo --when=turn",
      );
      await sends(
        page,
        async () => {
          await page
            .getByLabel("Relecteur par défaut", { exact: true })
            .selectOption({ label: "Neublox · Haiku 5.5" });
        },
        "agent set-default-reviewer",
        "Neublox",
      );
    },
  ],
  [
    "sans bot, la page Bots le dit avant le duo et garde Nouveau bot",
    async (page) => {
      await open(page, "ReglagesBotsVide");
      const note = await page.getByText(/^Aucun bot pour l’instant/).boundingBox();
      const duo = await page.getByText("Duo dans une session", { exact: true }).boundingBox();
      if (note === null || duo === null || note.y > duo.y) {
        throw new Error("la note sans bot ne précède pas le duo");
      }
      await button(page, "Nouveau bot").click();
      await dialog(page).waitFor({ state: "visible" });
    },
  ],
  [
    "une lecture des bots refusée montre l'erreur du démon, jamais une page vide",
    async (page) => {
      await open(page, "ReglagesBotsRefuse");
      await page.getByText("fixture: bot list --json").waitFor({ state: "visible" });
      if ((await page.getByText(/^Aucun bot/).count()) > 0) {
        throw new Error("un refus est présenté comme une liste vide");
      }
      await open(page, "AgentBotsRefuse");
      await page.getByText(/^fixture: bot show/).waitFor({ state: "visible" });
      await button(page, "Réessayer").waitFor({ state: "visible" });
    },
  ],
  [
    "Essayer dans un fil ouvre un nouveau fil avec l'agent du bot",
    async (page) => {
      await open(page, "ReglagesBots");
      await button(page, "@neublox_help").click();
      await button(page, "Essayer dans un fil").click();
      await page.locator('[data-fid="new-session-stage"]').waitFor({ state: "visible" });
      await page
        .getByRole("button", { name: /Neublox/ })
        .first()
        .waitFor({ state: "visible" });
    },
  ],
  [
    "les pages Passerelles et Notifications tiennent dans une fenêtre étroite",
    async (page) => {
      await settingsPageFits(page, "ReglagesPasserelles", "gateway-");
      await settingsPageFits(page, "ReglagesNotifications", "notice-");
    },
  ],
  [
    "chaque réglage d'une passerelle part au daemon",
    async (page) => {
      await open(page, "ReglagesPasserelles");
      const discord = page.locator('[data-fid="gateway-discord"]');
      const telegram = page.locator('[data-fid="gateway-telegram"]');
      await sends(
        page,
        async () => {
          await page
            .getByLabel("Surfaces par défaut d’une nouvelle session", { exact: true })
            .selectOption({ label: "App seulement" });
        },
        "gateway defaults --surfaces=app",
      );
      await sends(
        page,
        () => page.getByRole("radio", { name: "Surface active", exact: true }).click(),
        "gateway defaults --ask=active",
      );
      await sends(
        page,
        () => discord.getByRole("switch", { name: "Discord", exact: true }).click(),
        "gateway set --name=discord --enabled=off",
      );
      await sends(
        page,
        () => discord.getByRole("checkbox", { name: "Accords de neublox", exact: true }).click(),
        "gateway place --gateway=discord --project=neublox --approvals=on",
      );
      await telegram.getByRole("button", { name: "Autoriser un chat", exact: true }).click();
      await page.getByLabel("Identifiant du chat", { exact: true }).fill("4207");
      await sends(
        page,
        () => button(page, "Autoriser").click(),
        "gateway allow --gateway=telegram --chat=4207",
      );
      await sends(
        page,
        () => page.getByRole("switch", { name: "Web et téléphone", exact: true }).click(),
        "gateway access --enabled=off",
      );
    },
  ],
  [
    "un réglage de passerelle sans commande dit ce qui manque et ne part pas",
    async (page) => {
      const sent = sentCommands(page, "gateway ");
      await open(page, "ReglagesPasserellesSansCommande");
      const discord = page.getByRole("switch", { name: "Discord", exact: true });
      await discord.click();
      await page.getByText(/commande pour activer ou couper une passerelle/).waitFor();
      if (!(await discord.isChecked()) || sent.length > 0) {
        throw new Error(`un réglage sans commande est annoncé ou envoyé : ${sent.join(", ")}`);
      }
    },
  ],
  [
    "installer une passerelle donne la commande à lancer, sans rien installer",
    async (page) => {
      const sent = sentCommands(page, "plugin add");
      await open(page, "ReglagesPasserelles");
      await button(page, "Installer Slack").click();
      await dialog(page)
        .getByText(/^herrscher plugin add --module=.*herrscher-slack-gateway$/)
        .waitFor({ state: "visible" });
      if (sent.length > 0) {
        throw new Error("l'installation est partie sans passer par le terminal");
      }
    },
  ],
  [
    "une lecture des passerelles refusée montre l'erreur, jamais une page vide",
    async (page) => {
      await open(page, "ReglagesPasserellesRefuse");
      await page.getByText(/^fixture: gateway list/).waitFor({ state: "visible" });
      if ((await page.getByText(/^Aucune passerelle/).count()) > 0) {
        throw new Error("un refus est présenté comme une liste vide");
      }
    },
  ],
  [
    "chaque destination d'un événement part à son propriétaire, le bureau à l'app et le reste au daemon",
    async (page) => {
      await open(page, "ReglagesNotifications");
      const cell = (name: string) => page.getByRole("checkbox", { name, exact: true });
      await sends(page, () => cell("Tour terminé, Bureau").click(), "profile", "turn");
      await sends(
        page,
        () => cell("Tour terminé, Téléphone").click(),
        "notice route --event=turn --surface=phone --value=on",
      );
      await sends(
        page,
        () => cell("Accord demandé, Telegram").click(),
        "notice route --event=approval --surface=telegram --value=off",
      );
    },
  ],
  [
    "une destination sans commande dit ce qui manque et ne part pas",
    async (page) => {
      const sent = sentCommands(page, "notice route");
      await open(page, "ReglagesNotificationsSansCommande");
      await page.getByRole("checkbox", { name: "Tour terminé, Discord", exact: true }).click();
      await page.getByText(/commande pour choisir les destinations/).waitFor();
      if (sent.length > 0) {
        throw new Error(`une commande absente est partie : ${sent.join(", ")}`);
      }
    },
  ],
  [
    "des destinations illisibles montrent l'erreur du daemon et ne se changent pas",
    async (page) => {
      await open(page, "ReglagesNotificationsRefuse");
      await page.getByText(/fixture: notice routes/).waitFor({ state: "visible" });
      const phone = page.getByRole("checkbox", { name: "Tour terminé, Téléphone", exact: true });
      if (await phone.isEnabled()) {
        throw new Error("une destination inconnue se laisse changer");
      }
    },
  ],
  [
    "une coupure du daemon fige les réglages des passerelles et garde la dernière lecture",
    async (page) => {
      await open(page, "ReglagesPasserellesHorsLigne");
      const everywhere = page.getByRole("radio", { name: "Partout", exact: true });
      await everywhere.waitFor({ state: "visible" });
      await page.evaluate(() => window.dispatchEvent(new Event("fixture-release")));
      await page
        .getByText(/Ce qui suit vient de la dernière lecture/)
        .waitFor({ state: "visible" });
      if (await everywhere.isEnabled()) {
        throw new Error("le choix d'où demander un accord reste actif hors ligne");
      }
      if (await page.getByRole("switch").first().isEnabled()) {
        throw new Error("une passerelle se coupe encore hors ligne");
      }
    },
  ],
  [
    "la page Serveurs MCP tient dans une fenêtre étroite",
    (page) => settingsPageFits(page, "ReglagesMCP", "mcp-", mcpListArea),
  ],
  [
    "chaque réglage d'un serveur MCP part au daemon",
    async (page) => {
      await open(page, "ReglagesMCP");
      const flip = (name: string) => page.getByRole("switch", { name, exact: true });
      const choice = (group: string, name: string) =>
        page
          .getByRole("group", { name: group, exact: true })
          .getByRole("radio", { name, exact: true });
      await sends(
        page,
        () => button(page, "Se connecter").click(),
        "mcp connect --name=google-calendar",
      );
      await sends(
        page,
        () => flip("Google Agenda pour Companion").click(),
        "mcp disable --name=google-calendar --agent=Companion",
      );
      await sends(
        page,
        () => flip("Google Agenda pour Sessions sans agent").click(),
        "mcp disable --name=google-calendar --default",
      );
      await sends(
        page,
        () => choice("Règle pour list_events", "Jamais").click(),
        "mcp rule --name=google-calendar --tool=list_events --rule=never",
      );
      await sends(
        page,
        () => choice("Chargement des outils de Google Agenda", "À la demande").click(),
        "mcp loading --name=google-calendar --mode=on_demand",
      );
      await sends(
        page,
        () => button(page, "Désactiver").click(),
        "mcp disable --name=google-calendar",
      );
      await page.getByRole("button", { name: /Stripe/ }).click();
      await sends(page, () => button(page, "Activer").click(), "mcp enable --name=stripe");
    },
  ],
  [
    "un chargement d'outils sans commande dit ce qui manque et ne part pas",
    async (page) => {
      const sent = sentCommands(page, "mcp loading");
      await open(page, "ReglagesMCPSansCommande");
      await page.getByRole("radio", { name: "À la demande", exact: true }).click();
      await page.getByText(/commande pour choisir quand charger les outils/).waitFor();
      const kept = page.getByRole("radio", { name: "Toujours chargé", exact: true });
      if (!(await kept.isChecked()) || sent.length > 0) {
        throw new Error(`un réglage sans commande est annoncé ou envoyé : ${sent.join(", ")}`);
      }
    },
  ],
  [
    "le filtre des serveurs MCP ne garde que ceux à régler, puis celui qu'on cherche",
    async (page) => {
      await open(page, "ReglagesMCP");
      const list = page.locator(mcpListArea);
      const row = (name: RegExp) => list.getByRole("button", { name });
      await row(/GitHub/).waitFor({ state: "visible" });
      await list.getByRole("radio", { name: "À régler", exact: true }).click();
      await row(/GitHub/).waitFor({ state: "detached" });
      await page.getByLabel("Chercher un serveur", { exact: true }).fill("playwright");
      await row(/Google Agenda/).waitFor({ state: "detached" });
      await row(/Playwright/).waitFor({ state: "visible" });
      await page.getByLabel("Chercher un serveur", { exact: true }).fill("zzz");
      await seen(page, "Aucun serveur ne correspond à ce filtre.");
    },
  ],
  [
    "un serveur MCP en échec montre son journal sans le secret qu'il contient",
    async (page) => {
      await open(page, "ReglagesMCP");
      await page.getByRole("button", { name: /Playwright/ }).click();
      await button(page, "Journal du serveur").click();
      await dialog(page)
        .getByText(/--token=••••/)
        .waitFor({ state: "visible" });
      if ((await page.content()).includes("demo-value")) {
        throw new Error("le secret du journal est dans la page");
      }
    },
  ],
  [
    "ajouter un serveur MCP et importer un fichier trouvé partent au daemon",
    async (page) => {
      const sent = sentCommands(page, "mcp import");
      await open(page, "ReglagesMCP");
      await button(page, "Ajouter un serveur").click();
      const added = dialog(page);
      await added.getByLabel("Nom", { exact: true }).fill("fs");
      await added.getByLabel("Commande", { exact: true }).fill("npx");
      await sends(
        page,
        () => added.getByRole("button", { name: "Ajouter le serveur", exact: true }).click(),
        "mcp add",
        "--name=fs",
        "--command=npx",
      );
      await open(page, "ReglagesMCP");
      await button(page, "Voir et importer").click();
      const found = dialog(page).getByRole("button", {
        name: "Importer ~/.claude.json",
        exact: true,
      });
      await found.waitFor({ state: "visible" });
      if (sent.length > 0) {
        throw new Error("l'import est parti avant le clic");
      }
      await sends(page, () => found.click(), "mcp import --from=/demo/.claude.json");
    },
  ],
  [
    "une lecture des serveurs MCP refusée montre l'erreur, jamais une page vide",
    async (page) => {
      await open(page, "ReglagesMCPRefuse");
      await page.getByText(/^fixture: mcp list/).waitFor({ state: "visible" });
      if ((await page.getByText(/^Aucun serveur ajouté/).count()) > 0) {
        throw new Error("un refus est présenté comme une liste vide");
      }
    },
  ],
  [
    "une coupure du daemon fige les serveurs MCP et garde la dernière lecture",
    async (page) => {
      await open(page, "ReglagesMCPHorsLigne");
      const connect = button(page, "Se connecter");
      await connect.waitFor({ state: "visible" });
      await page.evaluate(() => window.dispatchEvent(new Event("fixture-release")));
      await page.getByText(/Ce qui suit date de la dernière lecture/).waitFor({ state: "visible" });
      if ((await connect.isEnabled()) || (await page.getByRole("switch").first().isEnabled())) {
        throw new Error("un serveur MCP se règle encore hors ligne");
      }
    },
  ],
  [
    "le choix de l'hôte et le déplacement des sessions partent au daemon",
    async (page) => {
      await open(page, "ReglagesHotes");
      await sends(
        page,
        () => selects(page, "Hôte par défaut", "build1"),
        "host placement --default-host=build1",
      );
      await page.getByText(/fixture: host placement --default-host/).waitFor({ state: "visible" });
      await sends(
        page,
        () => page.getByRole("radio", { name: "Entre deux tours", exact: true }).click(),
        "host placement --move=turn",
      );
    },
  ],
  [
    "un hôte plein ou hors ligne se règle sur chaque hôte distant",
    async (page) => {
      await open(page, "ReglagesHotes");
      await sends(
        page,
        () => selects(page, "Hôte plein ou hors ligne", "wait"),
        "host set",
        "--name=build1",
        "--when-full=wait",
      );
    },
  ],
  [
    "chaque plafond part au daemon pour l'hôte affiché, une valeur illisible ne part pas",
    async (page) => {
      const sent = sentCommands(page, "host ");
      await open(page, "ReglagesHotes");
      await page.getByRole("radio", { name: "build1", exact: true }).click();
      await seen(page, "Plafonds de build1");
      const cap = page.getByLabel("Sessions en parallèle", { exact: true });
      const memory = page.getByLabel("Plafond mémoire par outil", { exact: true });
      await cap.fill("beaucoup");
      await cap.blur();
      await seen(
        page,
        "Indique un nombre entier de sessions, ou laisse vide pour ne pas plafonner.",
      );
      await memory.fill("beaucoup");
      await memory.blur();
      await seen(page, "Indique une quantité de mémoire, par exemple 6 Go.");
      if (sent.length > 0) {
        throw new Error("une valeur illisible est partie au daemon");
      }
      await cap.fill("3");
      await sends(page, () => cap.blur(), "host set", "--name=build1", "--max-sessions=3");
      await memory.fill("8 Go");
      await sends(
        page,
        () => memory.blur(),
        "host limits",
        "--name=build1",
        "--tool-memory=8589934592",
      );
      await sends(
        page,
        () => page.getByRole("switch", { name: "Un seul outil lourd à la fois" }).click(),
        "host limits",
        "--name=build1",
        "--one-heavy-tool=true",
      );
      await sends(
        page,
        () => selects(page, "Process tué par le plafond", "retry"),
        "host limits",
        "--name=build1",
        "--on-killed=retry",
      );
    },
  ],
  [
    "sans la commande du daemon, un réglage d'hôte dit ce qui manque et n'envoie rien",
    async (page) => {
      const sent = sentCommands(page, "host ");
      await open(page, "ReglagesHotesSansCommande");
      await selects(page, "Hôte par défaut", "build1");
      await seen(page, "Ce daemon ne garde pas encore d’hôte par défaut.");
      await page.getByRole("radio", { name: "Jamais", exact: true }).click();
      await page.getByText(/^Ce daemon ne garde pas encore ce choix/).waitFor({ state: "visible" });
      await page.getByRole("switch", { name: "Un seul outil lourd à la fois" }).click();
      await seen(page, "Ce daemon n’a pas encore de file pour les outils lourds.");
      await selects(page, "Process tué par le plafond", "warn");
      await seen(page, "Ce daemon ne règle pas encore la suite d’un process tué.");
      if (sent.length > 0) {
        throw new Error(`une commande absente est partie : ${sent[0]}`);
      }
    },
  ],
  [
    "une règle donne son hôte à un projet qui n'en a pas",
    async (page) => {
      await open(page, "ReglagesHotes");
      await button(page, "Ajouter une règle").click();
      const offered = dialog(page).getByLabel("Projet", { exact: true });
      if ((await offered.textContent())?.includes("vogt")) {
        throw new Error("un projet qui a déjà son hôte est proposé");
      }
      await sends(
        page,
        () => dialog(page).getByRole("button", { name: "Ajouter la règle", exact: true }).click(),
        "project host-add --project=herrscher --host=build1",
      );
      await dialog(page)
        .getByText(/^fixture: project host-add/)
        .waitFor({ state: "visible" });
    },
  ],
  [
    "les machines se cherchent au clic, et un hôte ne s'enregistre qu'avec son empreinte",
    async (page) => {
      const sent = sentCommands(page, "host ");
      await open(page, "ReglagesHotes");
      await button(page, "Ajouter un hôte").click();
      const added = dialog(page);
      await added.getByLabel("Nom", { exact: true }).waitFor({ state: "visible" });
      await added.getByLabel("Nom", { exact: true }).fill("atelier");
      await page.evaluate(() => new Promise((painted) => requestAnimationFrame(painted)));
      if ((await added.getByText("nas", { exact: true }).count()) > 0) {
        throw new Error("la recherche est partie sans clic");
      }
      await added.getByRole("button", { name: "Chercher des machines", exact: true }).click();
      await added.getByText("Sources non lues : ssh.", { exact: true }).waitFor();
      await added.getByRole("button", { name: "Choisir", exact: true }).last().click();
      await added.getByLabel("Dossier de travail", { exact: true }).fill("/srv/herrscher");
      await added.getByLabel("Projets autorisés", { exact: true }).fill("herrscher");
      const register = added.getByRole("button", { name: "Enregistrer l’hôte", exact: true });
      await added.getByRole("button", { name: "Présenter l’empreinte", exact: true }).click();
      await register.waitFor({ state: "visible" });
      if ((await register.isEnabled()) || sent.length > 0) {
        throw new Error("l'hôte s'enregistre sans empreinte vérifiée");
      }
      await added.getByLabel("Empreinte vérifiée", { exact: true }).fill("SHA256:abc");
      await sends(
        page,
        () => register.click(),
        "host add",
        "--name=build2",
        "--ssh=deploy@build2",
        "--host-key=SHA256:abc",
      );
    },
  ],
  [
    "le menu d'un hôte le contrôle, lit ses comptes, le partage et y déplace une session",
    async (page) => {
      await open(page, "ReglagesHotes");
      await picksHostAction(page, "build1", "Contrôler");
      await seen(page, "build1 répond, 32 cœurs, 64 Go");
      await picksHostAction(page, "build1", "Comptes des providers");
      await dialog(page).getByText("Serveur", { exact: true }).waitFor({ state: "visible" });
      await dialog(page).getByRole("button", { name: "Fermer", exact: true }).click();
      await picksHostAction(page, "build1", "Projets et politique");
      await dialog(page).getByLabel("Projets autorisés", { exact: true }).fill("vogt, herrscher");
      await sends(
        page,
        () => dialog(page).getByRole("button", { name: "Enregistrer", exact: true }).click(),
        "host set",
        "--name=build1",
        "--allow-project=",
      );
      await dialog(page).getByRole("button", { name: "Fermer", exact: true }).click();
      await picksHostAction(page, "build1", "Y déplacer une session");
      await sends(
        page,
        () => dialog(page).getByRole("button", { name: "Déplacer", exact: true }).click(),
        "session move --name=catalogue-hotes --host=build1",
      );
    },
  ],
  [
    "un hôte ne se retire et ne se provisionne qu'après confirmation",
    async (page) => {
      const sent = sentCommands(page, "host ");
      await open(page, "ReglagesHotes");
      for (const [action, command] of [
        ["Provisionner", "host provision --name=build1"],
        ["Retirer", "host rm --name=build1"],
      ] as const) {
        await picksHostAction(page, "build1", action);
        const confirm = dialog(page).getByRole("button", { name: action, exact: true });
        await confirm.waitFor({ state: "visible" });
        if (sent.some((line) => line.includes(command))) {
          throw new Error(`${action} est parti sans confirmation`);
        }
        await sends(page, () => confirm.click(), command);
        await dialog(page).getByRole("button", { name: "Annuler", exact: true }).click();
      }
    },
  ],
  [
    "une clé d'hôte changée se voit et donne les commandes pour l'approuver",
    async (page) => {
      await open(page, "ReglagesHotesInjoignable");
      await seen(page, "Clé modifiée");
      await seen(page, "La clé de runner-eu a changé");
      await page.getByText(/host trust --name=runner-eu/).waitFor({ state: "visible" });
    },
  ],
  [
    "une lecture des hôtes refusée montre l'erreur, jamais un tableau vide",
    async (page) => {
      await open(page, "ReglagesHotesRefuse");
      await page.getByText(/^fixture: host list/).waitFor({ state: "visible" });
      if ((await page.getByRole("table").count()) > 0) {
        throw new Error("un refus est présenté comme un tableau vide");
      }
    },
  ],
  [
    "une coupure du daemon fige la page des hôtes et garde la dernière lecture",
    async (page) => {
      await open(page, "ReglagesHotesHorsLigne");
      const host = page.getByLabel("Hôte par défaut", { exact: true });
      await host.waitFor({ state: "visible" });
      await page.evaluate(() => window.dispatchEvent(new Event("fixture-release")));
      await page
        .getByText(/La liste ci-dessous date de la dernière lecture/)
        .waitFor({ state: "visible" });
      if ((await host.isEnabled()) || (await button(page, "Ajouter un hôte").isEnabled())) {
        throw new Error("un hôte se règle encore hors ligne");
      }
    },
  ],
  [
    "le rappel de la mémoire part au daemon, un nombre illisible ne part pas",
    async (page) => {
      const sent = sentCommands(page, "memory recall --");
      await open(page, "ReglagesMemoire");
      const items = page.getByLabel("Souvenirs injectés par tour", { exact: true });
      const budget = page.getByLabel("Budget de contexte", { exact: true });
      await items.fill("beaucoup");
      await items.blur();
      await seen(page, "Indique un nombre entier plus grand que zéro.");
      if (sent.some((command) => !command.includes("--json"))) {
        throw new Error("un nombre illisible est parti au daemon");
      }
      await items.fill("8");
      await sends(page, () => items.blur(), "memory recall", "--items=8");
      await budget.fill("6 000 jetons");
      await sends(page, () => budget.blur(), "memory recall", "--budget-tokens=6000");
      await sends(
        page,
        () => page.getByRole("switch", { name: /skills/ }).click(),
        "env set",
        "TERMINAL_LEARN",
      );
    },
  ],
  [
    "sans commande de rappel, la page de mémoire dit ce qui manque et n'envoie rien",
    async (page) => {
      const sent = sentCommands(page, "memory recall");
      await open(page, "ReglagesMemoireSansCommande");
      const items = page.getByLabel("Souvenirs injectés par tour", { exact: true });
      await items.fill("8");
      await items.blur();
      await seen(page, "Ce daemon ne garde pas encore le nombre de souvenirs injectés par tour.");
      await button(page, "Activer release-herrscher").click();
      await page.getByText(/ne sait pas encore activer une skill apprise/).waitFor();
      await button(page, "Refuser worktree-pr").click();
      await page.getByText(/ne sait pas encore refuser une skill apprise/).waitFor();
      if (sent.length > 0) {
        throw new Error(`parti au daemon : ${sent.join(", ")}`);
      }
    },
  ],
  [
    "la portée et la recherche choisissent les souvenirs affichés",
    async (page) => {
      await open(page, "ReglagesMemoire");
      const rows = page.locator('[data-fid="memory-table"] tbody tr');
      const shows = async (count: number, state: string) => {
        await rows.nth(count - 1).waitFor({ state: "visible" });
        await rows.nth(count).waitFor({ state: "detached" });
        if ((await rows.count()) !== count) {
          throw new Error(`${state} : ${await rows.count()} souvenirs au lieu de ${count}`);
        }
      };
      await shows(5, "tous");
      await page.getByRole("radio", { name: "Projet", exact: true }).click();
      await shows(2, "projet");
      await page.getByRole("radio", { name: "Tous", exact: true }).click();
      const search = page.getByLabel("Chercher un souvenir", { exact: true });
      await search.fill("commentaire");
      await shows(2, "recherche");
      await page.getByRole("radio", { name: "Global", exact: true }).click();
      await shows(1, "recherche globale");
      await search.fill("introuvable");
      await seen(page, "Aucun souvenir ne correspond à la recherche.");
      await search.fill("");
      await shows(3, "recherche vidée");
    },
  ],
  [
    "un souvenir s'ouvre, se modifie et ne part qu'une fois changé",
    async (page) => {
      await open(page, "ReglagesMemoire");
      await button(page, "Ouvrir Jamais de commentaire dans le code").click();
      const body = page.getByLabel("Texte", { exact: true });
      await body.waitFor({ state: "visible" });
      if (await button(page, "Enregistrer").isEnabled()) {
        throw new Error("un souvenir inchangé s'enregistre");
      }
      await page.getByLabel("Titre", { exact: true }).fill(" ");
      await seen(page, "Donne un titre au souvenir.");
      if (await button(page, "Enregistrer").isEnabled()) {
        throw new Error("un souvenir sans titre s'enregistre");
      }
      await page.getByLabel("Titre", { exact: true }).fill("Aucun commentaire");
      await body.fill("Le nom suffit.");
      await sends(
        page,
        () => button(page, "Enregistrer").click(),
        "memory record",
        "--key=domain/commentaires",
        "--kind=feedback",
        "Aucun commentaire",
        "Le nom suffit.",
      );
      await page.getByText(/^fixture: memory record/).waitFor({ state: "visible" });
    },
  ],
  [
    "oublier un souvenir demande confirmation",
    async (page) => {
      const sent = sentCommands(page, "memory forget");
      await open(page, "ReglagesMemoire");
      await button(page, "Actions sur Préfère le français").click();
      await button(page, "Oublier").click();
      await page.getByText(/^Préfère le français disparaît/).waitFor({ state: "visible" });
      await button(page, "Annuler").click();
      if (sent.length > 0) {
        throw new Error("un souvenir est oublié sans confirmation");
      }
      await button(page, "Ouvrir Jamais de commentaire dans le code").click();
      await button(page, "Oublier").click();
      await page.getByText(/^Jamais de commentaire dans le code disparaît/).waitFor();
      await sends(
        page,
        () => button(page, "Oublier").click(),
        "memory forget",
        "--key=domain/commentaires",
      );
    },
  ],
  [
    "sans lecture du texte, un souvenir donne son emplacement ; la liste s'allonge à la demande",
    async (page) => {
      await open(page, "ReglagesMemoireSansCommande");
      const rows = page.locator('[data-fid="memory-table"] tbody tr');
      if ((await rows.count()) !== 50) {
        throw new Error(`${await rows.count()} souvenirs affichés d'emblée au lieu de 50`);
      }
      await button(page, "Afficher 10 de plus").click();
      await rows.nth(59).waitFor({ state: "visible" });
      await button(page, "Ouvrir Note de session 1").click();
      await seen(page, "memoire/domain/note-1.md");
      if ((await button(page, "Enregistrer").count()) > 0) {
        throw new Error("un texte illisible se modifie");
      }
    },
  ],
  [
    "une skill apprise se lit, s'active et se refuse",
    async (page) => {
      await open(page, "ReglagesMemoire");
      await button(page, "Lire release-herrscher").click();
      await page.getByText(/Poser le tag sur master/).waitFor({ state: "visible" });
      await page.keyboard.press("Escape");
      await sends(
        page,
        () => button(page, "Activer release-herrscher").click(),
        "skill approve",
        "--key=agents/Rin/skills/release-herrscher",
      );
      await page.getByText(/fixture: skill approve/).waitFor({ state: "visible" });
      await sends(
        page,
        () => button(page, "Refuser worktree-pr").click(),
        "skill reject",
        "--key=agents/Rin/skills/worktree-pr",
      );
    },
  ],
  [
    "l'export de la mémoire ne prétend pas avoir écrit en démonstration",
    async (page) => {
      await open(page, "ReglagesMemoire");
      await button(page, "Exporter").click();
      await seen(page, "La démonstration n’écrit aucun fichier.");
    },
  ],
  [
    "une mémoire vide se dit, une lecture refusée montre l'erreur",
    async (page) => {
      await open(page, "ReglagesMemoireVide");
      await page.getByText(/^Aucun souvenir pour l’instant/).waitFor({ state: "visible" });
      await seen(page, "Aucune skill apprise n’attend ta validation.");
      await open(page, "ReglagesMemoireRefuse");
      await page.getByText(/^fixture: memory list/).waitFor({ state: "visible" });
      if (await button(page, "Exporter").isEnabled()) {
        throw new Error("une liste jamais lue s'exporte");
      }
    },
  ],
  [
    "une coupure du daemon fige la page de mémoire et garde la dernière lecture",
    async (page) => {
      await open(page, "ReglagesMemoireHorsLigne");
      const approve = button(page, "Activer release-herrscher");
      await approve.waitFor({ state: "visible" });
      await page.evaluate(() => window.dispatchEvent(new Event("fixture-release")));
      await page
        .getByText(/Ce qui suit date de la dernière lecture/)
        .first()
        .waitFor({ state: "visible" });
      if ((await approve.isEnabled()) || (await page.getByRole("switch").first().isEnabled())) {
        throw new Error("la mémoire se règle encore hors ligne");
      }
    },
  ],
  [
    "la page de mémoire tient dans une fenêtre étroite",
    (page) => settingsPageFits(page, "ReglagesMemoire", "memory-"),
  ],
  [
    "la proposition acceptée est celle affichée, son diff se lit comme du texte",
    async (page) => {
      await open(page, "ReglagesSkills");
      await button(page, "Diff complet").click();
      const diff = page.getByRole("dialog", { name: "Changements proposés pour rust-book" });
      await diff.getByText(/clippy et tests suivent la même règle/).waitFor({ state: "visible" });
      await page.keyboard.press("Escape");
      await diff.waitFor({ state: "detached" });
      await sends(
        page,
        () => button(page, "Accepter la v15").click(),
        "skill accept rust-book 1",
        "--expect=14",
      );
      await page.getByText(/fixture: skill accept/).waitFor({ state: "visible" });
    },
  ],
  [
    "refuser une proposition demande confirmation et porte la raison",
    async (page) => {
      const sent = sentCommands(page, "skill refuse");
      await open(page, "ReglagesSkills");
      await button(page, "Refuser").click();
      await page.getByLabel("Raison", { exact: true }).fill("trop large");
      if (sent.length > 0) {
        throw new Error("une proposition est refusée sans confirmation");
      }
      await sends(
        page,
        () => button(page, "Refuser la proposition").click(),
        "skill refuse rust-book 1",
        "--reason=trop large",
      );
    },
  ],
  [
    "le filtre et la recherche choisissent les skills affichées et leur détail",
    async (page) => {
      await open(page, "ReglagesSkills");
      const title = page.locator('[data-fid="skill-head"]');
      await page.getByRole("radio", { name: "À moi", exact: true }).click();
      await title.getByText("pixellab-pro").waitFor({ state: "visible" });
      await page.getByRole("radio", { name: "Apprises", exact: true }).click();
      await title.getByText("backfill-sans-notif").waitFor({ state: "visible" });
      await page.getByLabel("Filtrer les skills", { exact: true }).fill("introuvable");
      await seen(page, "Aucune skill ne correspond au filtre.");
      await title.waitFor({ state: "detached" });
    },
  ],
  [
    "une skill se donne à un agent, se retire et dit ce que l'agent n'hérite plus",
    async (page) => {
      await open(page, "ReglagesSkills");
      const uses = page.locator('[data-fid="skill-uses"]');
      await sends(
        page,
        () => uses.getByRole("switch", { name: /Rin/ }).click(),
        "skill activate",
        "--name=rust-book",
        "--agent=Rin",
        "--off",
      );
      await uses.getByRole("switch", { name: /Companion/ }).click();
      await page.getByText(/Il a maintenant le sien pour cette skill/).waitFor();
      await button(page, "4 sur 6, voir tous les agents").click();
      await uses.getByText("Archiviste", { exact: true }).waitFor({ state: "visible" });
    },
  ],
  [
    "changer de propriétaire demande lequel et confirmation",
    async (page) => {
      const sent = sentCommands(page, "skill share");
      await open(page, "ReglagesSkills");
      await page.getByRole("radio", { name: "Projet", exact: true }).last().click();
      await seen(page, "Tous ceux qui travaillent sur le projet choisi recevront cette skill.");
      if (sent.length > 0) {
        throw new Error("une skill change de propriétaire sans confirmation");
      }
      await sends(
        page,
        () => button(page, "Changer de propriétaire").click(),
        "skill share rust-book",
        "--owner=project:herrscher",
      );
    },
  ],
  [
    "revenir à une version reprend celle choisie",
    async (page) => {
      await open(page, "ReglagesSkills");
      await button(page, "Revenir à une version").click();
      await sends(
        page,
        () => button(page, "Reprendre cette version").click(),
        "skill revert rust-book",
        "--to=13",
      );
    },
  ],
  [
    "une skill trouvée sur la machine s'importe au nom choisi",
    async (page) => {
      await open(page, "ReglagesSkills");
      await button(page, "Voir et importer").click();
      await seen(page, "déjà dans la bibliothèque");
      await sends(
        page,
        () => button(page, "Importer ui-polish").click(),
        "skill import ui-polish",
        "--from=~/.claude/skills",
        "--owner=me",
      );
    },
  ],
  [
    "un dépôt se montre avant d'être suivi, une adresse secrète ne part pas",
    async (page) => {
      const sent = sentCommands(page, "skill repo follow");
      await open(page, "ReglagesSkills");
      await button(page, "Brancher un dépôt").click();
      const origin = page.getByLabel("Adresse du dépôt", { exact: true });
      await origin.fill("https://jeton@example.com/a/b");
      await page.getByText(/^Cette adresse contient un identifiant secret/).waitFor();
      if (
        (await button(page, "Voir ce qui changerait").isEnabled()) ||
        (await origin.getAttribute("type")) !== "password"
      ) {
        throw new Error("une adresse secrète part ou s'affiche");
      }
      await origin.fill("vskstudio/outils");
      await button(page, "Voir ce qui changerait").click();
      await seen(page, "Aperçu, rien n’a encore changé");
      await button(page, "Suivre le dépôt").click();
      await seen(page, "Appliqué");
      if (sent.length > 0) {
        throw new Error("le suivi envoie une commande que le daemon ne connaît pas");
      }
    },
  ],
  [
    "une nouvelle skill attend un nom et un contenu",
    async (page) => {
      await open(page, "ReglagesSkills");
      await button(page, "Nouvelle skill").click();
      await page.getByLabel("Nom", { exact: true }).fill("ma-skill");
      if (await button(page, "Créer la skill").isEnabled()) {
        throw new Error("une skill vide se crée");
      }
      await page.getByLabel("Contenu de SKILL.md", { exact: true }).fill("# Ma skill");
      await sends(
        page,
        () => button(page, "Créer la skill").click(),
        "skill create ma-skill",
        "--owner=me",
        "# Ma skill",
      );
    },
  ],
  [
    "une skill livrée par un plugin ne se modifie pas et le dit",
    async (page) => {
      await open(page, "ReglagesSkillsLectureSeule");
      await page.getByText(/^Cette skill arrive avec un plugin/).waitFor({ state: "visible" });
      await button(page, "Actions sur la skill").click();
      await button(page, "Lire la skill").waitFor({ state: "visible" });
      if (
        (await button(page, "Modifier").count()) > 0 ||
        (await button(page, "Revenir à une version").count()) > 0
      ) {
        throw new Error("une skill en lecture seule se modifie");
      }
    },
  ],
  [
    "une skill illisible, une bibliothèque vide et une lecture refusée se disent",
    async (page) => {
      await open(page, "ReglagesSkillsIllisible");
      await seen(page, "Le daemon n’arrive pas à lire cette skill.");
      await open(page, "ReglagesSkillsVide");
      await seen(page, "Aucune skill dans la bibliothèque.");
      await open(page, "ReglagesSkillsRefuse");
      await page.getByText(/^fixture: skill list/).waitFor({ state: "visible" });
      if (await button(page, "Importer").isEnabled()) {
        throw new Error("une bibliothèque jamais lue s'importe");
      }
    },
  ],
  [
    "une coupure du daemon fige la bibliothèque et garde la dernière lecture",
    async (page) => {
      await open(page, "ReglagesSkillsHorsLigne");
      const accept = button(page, "Accepter la v15");
      await accept.waitFor({ state: "visible" });
      await page.evaluate(() => window.dispatchEvent(new Event("fixture-release")));
      await seen(
        page,
        "Le daemon est hors ligne. La liste ci-dessous date de la dernière lecture.",
      );
      if ((await accept.isEnabled()) || (await button(page, "Nouvelle skill").isEnabled())) {
        throw new Error("la bibliothèque se règle encore hors ligne");
      }
    },
  ],
  [
    "la page des skills tient dans une fenêtre étroite",
    (page) => settingsPageFits(page, "ReglagesSkills", "skill-"),
  ],
  [
    "la page des hôtes tient dans une fenêtre étroite",
    (page) => settingsPageFits(page, "ReglagesHotes", "hosts-"),
  ],
  [
    "la pastille MCP ouvre et ferme les outils de la session, le clavier aussi",
    async (page) => {
      await open(page, "MCPSession");
      const tools = page.getByRole("dialog", { name: "Outils MCP de la session" });
      const chip = button(page, "5 MCP, 1 à connecter");
      await tools.waitFor({ state: "visible" });
      await chip.click();
      await tools.waitFor({ state: "detached" });
      await chip.click();
      await tools.waitFor({ state: "visible" });
      await page.keyboard.press("Escape");
      await tools.waitFor({ state: "detached" });
    },
  ],
  [
    "chaque réglage de la fenêtre des outils vaut pour cette session et part au daemon",
    async (page) => {
      await open(page, "MCPSessionSansDetail");
      const github = page.getByRole("switch", { name: "GitHub", exact: true });
      await github.click();
      await seen(page, "coupé pour cette session");
      await button(page, "4 MCP, 1 à connecter").waitFor({ state: "visible" });
      await github.click();
      await button(page, "5 MCP, 1 à connecter").waitFor({ state: "visible" });
      await sends(
        page,
        () => button(page, "Se connecter à Google Agenda").click(),
        "mcp connect --name=google-calendar",
      );
      await sends(
        page,
        () => button(page, "Relancer Playwright").click(),
        "mcp restart --name=playwright",
      );
    },
  ],
  [
    "une coupure refusée laisse le serveur allumé dans les outils de la session",
    async (page) => {
      await open(page, "MCPSession");
      const github = page.getByRole("switch", { name: "GitHub", exact: true });
      await sends(page, () => github.click(), "mcp disable --name=github --session=hr-286");
      await page.getByText(/fixture: mcp disable/).waitFor({ state: "visible" });
      if (!(await github.isChecked())) {
        throw new Error("une coupure refusée est montrée comme faite");
      }
    },
  ],
  [
    "le bandeau des outils lance la connexion du serveur voulu par l'agent",
    async (page) => {
      await open(page, "MCPSession");
      await seen(
        page,
        "Claude a voulu lire ton agenda. Connecte Google Agenda, le tour reprend tout seul.",
      );
      await sends(
        page,
        () => button(page, "Se connecter").click(),
        "mcp connect --name=google-calendar",
      );
    },
  ],
  [
    "les outils de herrscher ne se coupent pas pour une session, et la fenêtre le dit",
    async (page) => {
      const sent = sentCommands(page, "mcp disable");
      await open(page, "MCPSession");
      const own = page.getByRole("switch", { name: "herrscher", exact: true });
      await own.click();
      await page.getByText(/commande pour couper ses propres outils/).waitFor();
      if (!(await own.isChecked()) || sent.length > 0) {
        throw new Error(`une coupure impossible est annoncée ou envoyée : ${sent.join(", ")}`);
      }
    },
  ],
  [
    "les liens de la fenêtre des outils mènent au réglage d'où viennent les serveurs",
    async (page) => {
      const list = page.locator(mcpListArea);
      for (const link of ["Gérer les serveurs", "changer les serveurs prévus"]) {
        await open(page, "MCPSession");
        await button(page, link).click();
        await list.waitFor({ state: "visible" });
      }
      await open(page, "MCPSessionAgent");
      await seen(page, "Companion : les serveurs choisis pour cet agent");
      await button(page, "changer les serveurs prévus").click();
      await page.getByRole("heading", { name: "Companion" }).first().waitFor({ state: "visible" });
      await page.getByRole("tab", { name: /Outils/, selected: true }).waitFor({ state: "visible" });
    },
  ],
  [
    "hors ligne, les outils de la session restent lisibles et ne se règlent plus",
    async (page) => {
      await open(page, "MCPSessionHorsLigne");
      const github = page.getByRole("switch", { name: "GitHub", exact: true });
      await github.waitFor({ state: "visible" });
      await page.evaluate(() => window.dispatchEvent(new Event("fixture-release")));
      await page.getByText(/Ce qui suit date de la dernière lecture/).waitFor({ state: "visible" });
      if ((await github.isEnabled()) || (await button(page, "Se connecter").isEnabled())) {
        throw new Error("un outil de la session se règle encore hors ligne");
      }
    },
  ],
  [
    "la fenêtre des outils et la barre de contexte tiennent dans une fenêtre étroite",
    async (page) => {
      for (const [width, height] of [
        [360, 800],
        [720, 800],
        [1440, 480],
      ] as const) {
        await page.setViewportSize({ width, height });
        await open(page, "MCPSession");
        const box = await page.locator('[data-fid="session-tools"]').boundingBox();
        const gauge = await page.getByText("contexte 41 %", { exact: true }).boundingBox();
        if (box === null || gauge === null) {
          throw new Error(`la fenêtre ou la jauge manque à ${width} px`);
        }
        const right = Math.max(box.x + box.width, gauge.x + gauge.width);
        if (box.y < 0 || box.x < 0 || right > width) {
          throw new Error(`la fenêtre ou la jauge déborde à ${width} x ${height} px`);
        }
        const manage = button(page, "Gérer les serveurs");
        await manage.scrollIntoViewIfNeeded();
        await manage.click({ trial: true });
      }
    },
  ],
  [
    "la relance, les heures calmes et le son se règlent depuis la page Notifications",
    async (page) => {
      await open(page, "ReglagesNotifications");
      await sends(
        page,
        async () => {
          await page
            .getByLabel("Relancer sur le téléphone", { exact: true })
            .selectOption({ label: "après 5 min" });
        },
        "approve quiet --remind=5m0s",
      );
      await sends(
        page,
        () => page.getByRole("switch", { name: "Ne pas déranger", exact: true }).click(),
        "approve quiet --from=off",
      );
      await sends(
        page,
        async () => {
          await page.getByLabel("Son", { exact: true }).selectOption({ label: "Aucun" });
        },
        "profile",
        "none",
      );
    },
  ],
  [
    "Envoyer un test montre une notification sur ce bureau et n'envoie rien au daemon",
    async (page) => {
      await open(page, "ReglagesNotifications");
      const sent = sentCommands(page, "notice ");
      await button(page, "Envoyer un test").click();
      await seen(page, "Voilà comment une notification apparaît sur ce bureau.");
      if (sent.length > 0) {
        throw new Error(`le test est parti au daemon : ${sent.join(", ")}`);
      }
    },
  ],
  [
    "l'aperçu montre chaque sorte de notification",
    async (page) => {
      await open(page, "ReglagesNotifications");
      const preview = page.locator('[data-fid="notice-preview"]');
      await preview.getByRole("radio", { name: "Fin", exact: true }).click();
      await seen(page, "Tour terminé, Synchro du studio Roblox");
      await preview.getByRole("radio", { name: "Échec", exact: true }).click();
      await seen(page, "studio_sync_test échoue, 1 vérification sur 48");
    },
  ],
  [
    "nettoyer les worktrees fusionnés nomme ce qui part, puis les supprime un par un",
    async (page) => {
      await open(page, "ReglagesWorktrees");
      await button(page, "Nettoyer 3 fusionnés").click();
      for (const branch of ["fix/learned-skills-native", "fix/studio-lint", "feat/cache-tiers"]) {
        await dialog(page).getByText(branch, { exact: true }).waitFor({ state: "visible" });
      }
      const sent = sentCommands(page, "worktree delete");
      await button(page, "Supprimer 3 worktrees").click();
      await page
        .getByText(/worktree delete/)
        .nth(2)
        .waitFor({ state: "visible" });
      if (sent.length !== 3 || sent.some((line) => line.includes("force"))) {
        throw new Error(`envoyé : ${sent.join(" | ")}`);
      }
    },
  ],
  [
    "supprimer un worktree demande confirmation, et dit le travail non poussé",
    async (page) => {
      await page.setViewportSize({ width: 720, height: 900 });
      await open(page, "ReglagesWorktrees");
      const sent = sentCommands(page, "worktree delete");
      await button(page, "Supprimer le worktree fix/state-legacy").click();
      await dialog(page).getByText("2 commits ne sont pas poussés.").waitFor({ state: "visible" });
      await dialog(page).getByRole("button", { name: "Annuler", exact: true }).last().click();
      await dialog(page).waitFor({ state: "hidden" });
      if (sent.length > 0) {
        throw new Error(`annulé, et pourtant envoyé : ${sent.join(" | ")}`);
      }
      await button(page, "Supprimer le worktree fix/state-legacy").click();
      await sends(
        page,
        () => button(page, "Supprimer le worktree").click(),
        "worktree delete",
        ".herrscher/wt/state-legacy",
      );
    },
  ],
  [
    "reprendre un worktree libre ouvre une session sur son dossier",
    async (page) => {
      await open(page, "ReglagesWorktrees");
      await button(page, "Reprendre").click();
      await page.locator('[data-fid="new-session-stage"]').waitFor({ state: "visible" });
      await page.getByText("state-legacy", { exact: true }).first().waitFor({ state: "visible" });
    },
  ],
  [
    "le filtre des worktrees garde les utilisés, puis les fusionnés, et le dépôt se change",
    async (page) => {
      await open(page, "ReglagesWorktrees");
      const table = page.locator('[data-fid="worktrees-table"]');
      const branches = (names: string[]) => tableShows(table, names);
      const all = [
        "feat/protocol-schema",
        "feat/studio-sync",
        "fix/state-legacy",
        "fix/learned-skills-native",
      ];
      await branches(all);
      await table.getByRole("radio", { name: "Utilisés" }).click();
      await branches(all.slice(0, 2));
      await table.getByRole("radio", { name: "Fusionnés" }).click();
      await branches(all.slice(3));
      await button(page, "Dépôt affiché : Herrscherd/herrscher").click();
      await page.getByRole("option", { name: /neublox/ }).click();
      await branches(["fix/studio-lint"]);
    },
  ],
  [
    "chaque règle s'enregistre, et un refus du daemon se lit à côté du réglage sans le changer",
    async (page) => {
      await open(page, "ReglagesWorktrees");
      const rules = page.locator('[data-fid="worktrees-rules"]');
      const base = rules.getByLabel("Base par défaut", { exact: true });
      await sends(
        page,
        () => base.selectOption("head").then(() => undefined),
        "worktree set-rules",
        "--project=herrscher",
        "--base=head",
      );
      await rules.getByText(/--base=head/).waitFor({ state: "visible" });
      if ((await base.inputValue()) !== "origin") {
        throw new Error(`la base refusée reste affichée : ${await base.inputValue()}`);
      }
      const name = rules.getByLabel("Nom des branches", { exact: true });
      await name.fill("{titre}");
      await sends(page, () => name.blur(), "worktree set-rules", "--template={titre}");
      await sends(
        page,
        () =>
          rules
            .getByLabel("Après la fusion de la PR", { exact: true })
            .selectOption("keep")
            .then(() => undefined),
        "worktree set-rules",
        "--after-merge=keep",
      );
      await sends(
        page,
        () => rules.getByRole("switch", { name: "Pousser à la fin du tour" }).click(),
        "worktree set-rules",
        "--push=manual",
      );
      await button(page, "Ajouter").click();
      const pattern = page.getByLabel("Branche ou motif", { exact: true });
      await pattern.fill("prod");
      await sends(
        page,
        () => button(page, "Interdire").click(),
        "worktree set-rules",
        "master",
        "release/*",
        "prod",
      );
      await sends(
        page,
        () => button(page, "Retirer release/*").click(),
        "worktree set-rules",
        "--forbidden=master",
      );
    },
  ],
  [
    "la page des worktrees tient dans une fenêtre étroite",
    (page) => settingsPageFits(page, "ReglagesWorktrees", "worktrees-"),
  ],
  [
    "une session sur un autre hôte montre les comptes de cet hôte et le dit",
    async (page) => {
      await open(page, "NouvelleSessionVide");
      const sentence = page.getByText(/^La session tournera sur/);
      await button(page, "Ce poste").click();
      await page.getByRole("option", { name: /runner-eu/ }).click();
      await seen(page, "La session tournera sur runner-eu, avec ses fichiers.");
      await page.getByRole("option", { name: /Ce poste/ }).click();
      await sentence.waitFor({ state: "hidden" });
      await button(page, "Ce poste").click();
      if ((await sentence.count()) > 0) {
        throw new Error("la phrase reste affichée pour ce poste");
      }
      await page.getByRole("option", { name: /runner-eu/ }).click();
      await page.keyboard.press("Escape");
      await page.getByRole("button", { name: /^Modèle/ }).click();
      await page.getByRole("option", { name: /Opus 5\.5/ }).click();
      await page.getByRole("button", { name: /^Modèle/ }).click();
      await page.getByRole("button", { name: /Serveur/ }).waitFor({ state: "visible" });
      if (!(await page.getByRole("button", { name: /Ancien/ }).isDisabled())) {
        throw new Error("un compte non connecté se laisse choisir");
      }
      if ((await page.getByRole("button", { name: /VSK Studio/ }).count()) > 0) {
        throw new Error("un compte de ce poste est proposé sur runner-eu");
      }
      await page.getByRole("button", { name: /Serveur/ }).click();
      await page.keyboard.press("Escape");
      await page.locator("textarea").fill("Mets à jour la doc");
      await button(page, "Choisis un projet").click();
      await page
        .getByRole("option", { name: /herrscher/ })
        .first()
        .click();
      await sends(
        page,
        () => button(page, "Lancer la session").click(),
        "session create",
        "--account=Serveur",
        "--host=runner-eu",
      );
    },
  ],
  [
    "un provider s'éteint par le réglage du daemon, et l'interrupteur attend la mise en route",
    async (page) => {
      await open(page, "ReglagesProviders");
      const grok = page.getByRole("switch", { name: "Activer Grok", exact: true });
      await sends(page, () => grok.click(), "config set", "backends.grok.enabled", "false");
      const gemini = page.getByRole("switch", { name: "Activer Gemini CLI", exact: true });
      if ((await gemini.count()) > 0) {
        throw new Error("Gemini CLI n'est pas installé et montre un interrupteur");
      }
    },
  ],
  [
    "installer et connecter un provider donnent la commande du daemon à lancer",
    async (page) => {
      await open(page, "ReglagesProviders");
      await button(page, "Installer, Gemini CLI").click();
      await seen(page, "npm install -g @google/gemini-cli");
      await redetectCloses(page);
      await button(page, "Se connecter avec Google, Google Antigravity").click();
      await seen(page, "antigravity login");
      await redetectCloses(page);
      await button(page, "Se reconnecter, Cursor Agent").click();
      await seen(page, "cursor-agent login");
    },
  ],
  [
    "une clé s'enregistre dans la variable demandée par le provider",
    async (page) => {
      await open(page, "ReglagesProviders");
      await button(page, "Ajouter une clé, OpenRouter").click();
      const field = dialog(page).getByLabel("Clé API", { exact: true });
      if ((await field.getAttribute("type")) !== "password") {
        throw new Error("la clé se lit à l'écran pendant la saisie");
      }
      await field.fill("sk-or-demo");
      await sends(
        page,
        () => button(page, "Enregistrer la clé").click(),
        "env set",
        "OPENROUTER_API_KEY",
        "sk-or-demo",
      );
    },
  ],
  [
    "un compte s'ajoute et se retire par une commande à lancer, et devient celui par défaut",
    async (page) => {
      await open(page, "ReglagesProviders");
      await button(page, "Ajouter un compte").click();
      await dialog(page).getByLabel("Nom du compte", { exact: true }).fill("travail");
      await seen(page, "herrscher account add claude travail");
      await redetectCloses(page);
      await chooseForAccount(page, 1, "Retirer");
      await seen(page, "herrscher account remove claude 'VSK Studio'");
      await redetectCloses(page);
      await sends(
        page,
        () => chooseForAccount(page, 1, "Utiliser par défaut"),
        "connection default",
        "claude:VSK Studio",
      );
    },
  ],
  [
    "ce qui suit un quota épuisé se choisit dans la page et part au daemon",
    async (page) => {
      await open(page, "ReglagesProviders");
      const fallback = page.getByLabel("Quand le quota est épuisé", { exact: true });
      const [shown, needed] = await fallback.evaluate((select) => [
        select.clientWidth,
        select.scrollWidth,
      ]);
      if (needed > shown) {
        throw new Error(`le choix de repli est tronqué : ${needed} px pour ${shown}`);
      }
      await sends(
        page,
        async () => {
          await fallback.selectOption("planned");
        },
        "config set",
        "accounts.fallback",
        "false",
      );
    },
  ],
  [
    "un modèle masqué et un effort choisi partent au daemon",
    async (page) => {
      await open(page, "ReglagesProviders");
      const models = page.locator('[data-fid="provider-claude-models"]');
      await sends(
        page,
        () => models.getByRole("button", { name: "Opus 5.5", exact: true }).click(),
        "env set",
        "HERRSCHER_MODELS_HIDDEN",
        "claude-fable-5-2,claude-opus-5-5",
      );
      await sends(
        page,
        () => models.getByRole("radio", { name: "max", exact: true }).click(),
        "settings set",
        "--plugin=claude",
        "--key=effort",
        "--value=max",
      );
    },
  ],
  [
    "ajouter un provider liste ceux qui attendent et compose la commande du plugin",
    async (page) => {
      await open(page, "ReglagesProviders");
      await button(page, "Ajouter un provider").click();
      await dialog(page).getByText("OpenRouter", { exact: true }).waitFor({ state: "visible" });
      await dialog(page)
        .getByLabel("Module Go du plugin", { exact: true })
        .fill("github.com/exemple/herrscher-outil");
      await seen(page, "herrscher plugin add --module=github.com/exemple/herrscher-outil");
      await dialog(page).getByRole("button", { name: "Installer, Gemini CLI" }).click();
      await seen(page, "Installer Gemini CLI");
    },
  ],
  [
    "une carte repliée se déplie et le pied mène à Mes connexions",
    async (page) => {
      await open(page, "ReglagesProviders");
      await button(page, "Configurer, Codex").click();
      await page
        .locator('[data-fid="provider-codex-accounts"]')
        .getByText("ChatGPT Plus", { exact: true })
        .first()
        .waitFor({ state: "visible" });
      await button(page, "Mes connexions").first().click();
      await page.getByRole("heading", { name: "Mes connexions" }).first().waitFor();
    },
  ],
  [
    "la barre de l'âme compte les lignes modifiées, enregistre par le démon et annule",
    async (page) => {
      await open(page, "ModeAgents");
      await seen(page, "2 lignes modifiées");
      await sends(
        page,
        () => button(page, "Enregistrer").click(),
        "fixture: agent set-soul --name=Rin",
        "Tu parles à Shan en français, sans détour.",
      );
      await page
        .getByText(/fixture: agent set-soul/)
        .first()
        .waitFor({ state: "visible" });
      await seen(page, "2 lignes modifiées");
      await button(page, "Annuler").first().click();
      await page.getByText("2 lignes modifiées", { exact: true }).waitFor({ state: "detached" });
    },
  ],
  [
    "l'aperçu rend l'âme mise en forme et l'historique reprend une version",
    async (page) => {
      await open(page, "ModeAgents");
      await soulMode(page, "Aperçu").check();
      await page.getByRole("heading", { name: "Ce que tu ne fais pas" }).waitFor();
      await soulMode(page, "Historique").check();
      await button(page, "Reprendre cette version").last().click();
      await page
        .getByRole("textbox", { name: "Âme de Rin", exact: true })
        .waitFor({ state: "visible" });
      await seen(page, "1 ligne modifiée");
    },
  ],
  [
    "Ctrl I mène à la demande de réécriture, qui part avec l'âme affichée",
    async (page) => {
      await open(page, "ModeAgents");
      await page.keyboard.press("Control+i");
      await page.keyboard.type("plus patiente");
      await sends(
        page,
        () => page.keyboard.press("Enter"),
        "fixture: agent soul write --prompt=plus patiente",
        "--soul=# Rin",
      );
      await page
        .getByRole("alert")
        .getByText(/agent soul write/)
        .waitFor({ state: "visible" });
    },
  ],
  [
    "relancer la session enregistre d'abord l'âme, puis relance quand il n'y a rien à enregistrer",
    async (page) => {
      await open(page, "ModeAgents");
      const relaunch = button(page, "Relancer avec la nouvelle");
      await sends(page, () => relaunch.click(), "fixture: agent set-soul --name=Rin");
      await button(page, "Annuler").first().click();
      await sends(
        page,
        () => relaunch.click(),
        "fixture: session relaunch --name=inventaire-protocole",
      );
    },
  ],
  [
    "Voir ouvre le fichier commun, et la présence d'un bot se règle ou se lie",
    async (page) => {
      await open(page, "ModeAgents");
      await button(page, "Voir").click();
      await dialog(page)
        .getByText(/Réponses en français, sans tiret long/)
        .waitFor({ state: "visible" });
      await page.keyboard.press("Escape");
      await dialog(page).waitFor({ state: "detached" });
      await page.locator('[data-fid="agent-side"]').getByRole("switch").first().click();
      await button(page, "Annuler").first().click();
      await button(page, "Lier").click();
      await page.getByRole("tab", { name: /^Bots/, selected: true }).waitFor();
    },
  ],
  [
    "un réglage du bot se lit dans la commande affichée, s'annule, puis part au daemon",
    async (page) => {
      await open(page, "AgentBots");
      const nickname = page.getByLabel("Surnom", { exact: true });
      const saved = await nickname.inputValue();
      await nickname.fill("Rin de garde");
      await page
        .locator('[data-fid="agent-side"]')
        .getByTitle(/bot set .*--nickname 'Rin de garde'/)
        .waitFor();
      await button(page, "Annuler").click();
      if ((await nickname.inputValue()) !== saved) {
        throw new Error("Annuler garde le surnom modifié");
      }
      await nickname.fill("Rin de garde");
      await sends(
        page,
        () => button(page, "Enregistrer").click(),
        "bot set",
        "--gateway=discord",
        "--nickname=Rin de garde",
      );
    },
  ],
  [
    "remplacer le jeton donne la commande du terminal, sans champ de saisie",
    async (page) => {
      await open(page, "AgentBots");
      await button(page, "Remplacer le jeton").click();
      await dialog(page)
        .getByText(/bot token/)
        .first()
        .waitFor({ state: "visible" });
      if ((await dialog(page).getByRole("textbox").count()) > 0) {
        throw new Error("le jeton se saisit dans l'app");
      }
    },
  ],
  [
    "chaque commande de l'onglet Bots reste atteignable dans une fenêtre étroite",
    async (page) => {
      for (const width of [720, 360]) {
        await page.setViewportSize({ width, height: 900 });
        await open(page, "AgentBots");
        const wide = await page.locator('[data-fid="agent-detail"]').evaluate((root) =>
          [...root.querySelectorAll("button, input, select")]
            .filter((part) => part.closest('[role="tablist"]') === null)
            .filter((part) => part.getBoundingClientRect().right > window.innerWidth + 1)
            .map((part) => part.textContent?.trim().slice(0, 40)),
        );
        if (wide.length > 0) {
          throw new Error(`à ${width} px, dépassent : ${wide.join(" | ")}`);
        }
      }
    },
  ],
  [
    "« Modifier le moteur » ouvre les réglages du moteur depuis le menu de l'agent",
    async (page) => {
      await open(page, "ModeAgents");
      await button(page, "Plus d’actions").click();
      await button(page, "Modifier le moteur").click();
      await dialog(page).waitFor({ state: "visible" });
    },
  ],
  [
    "chaque choix du nouvel agent se lit dans la commande affichée",
    async (page) => {
      await open(page, "AgentNouveau");
      await plannedCommand(page, "agent create pixel", "--tags=art", "--backend=claude");
      await plannedCommand(page, "mcp enable --name=imagebank --agent=pixel");
      await dialog(page).getByRole("radio", { name: "Relecteur", exact: true }).check();
      await plannedCommand(page, "# Relecteur");
      await dialog(page)
        .getByRole("combobox", { name: "Hôte", exact: true })
        .selectOption({ label: "build1" });
      await plannedCommand(page, "--host=build1");
      await dialog(page).getByRole("checkbox", { name: "github", exact: true }).check();
      await plannedCommand(page, "mcp enable --name=github --agent=pixel");
      await dialog(page)
        .getByRole("combobox", { name: "Compte", exact: true })
        .selectOption({ label: "Compte par défaut" });
      await dialog(page)
        .getByRole("combobox", { name: "Moteur", exact: true })
        .selectOption({ label: "Défaut de herrscher" });
      await dialog(page).getByRole("switch", { name: "Exposer comme bot", exact: true }).click();
      const line = await dialog(page).locator('[title^="herrscher "]').getAttribute("title");
      const dropped = ["set-account", "--backend", "set-model", "set-bot"].filter((part) =>
        line?.includes(part),
      );
      if (dropped.length > 0) {
        throw new Error(`la commande garde ${dropped.join(", ")} : ${line}`);
      }
    },
  ],
  [
    "un nom sans lettre bloque la création, et un refus du démon se lit dans le dialogue",
    async (page) => {
      await open(page, "AgentNouveau");
      const name = dialog(page).getByRole("textbox", { name: "Nom", exact: true });
      await name.fill("!!!");
      await seen(page, "Le nom doit contenir au moins une lettre ou un chiffre.");
      await button(page, "Créer l’agent").and(page.locator(":disabled")).waitFor();
      await name.fill("Autre");
      await sends(
        page,
        () => button(page, "Créer l’agent").click(),
        "fixture: agent create --name=autre",
      );
      await seen(page, "L’agent n’a pas été créé.");
    },
  ],
  [
    "un agent créé dont un réglage est refusé le dit, sans proposer de le recréer",
    async (page) => {
      await open(page, "AgentNouveau");
      await sends(
        page,
        () => button(page, "Créer l’agent").click(),
        "fixture: agent set-bot --name=pixel --gateway=telegram --value=on",
      );
      await seen(page, "L’agent pixel est créé, mais ces réglages n’ont pas été appliqués.");
      await button(page, "Créer l’agent").and(page.locator(":disabled")).waitFor();
    },
  ],
  [
    "Décrire mène au champ vide, puis demande l'âme au démon",
    async (page) => {
      await open(page, "AgentNouveau");
      await button(page, "Décrire").click();
      await page.keyboard.type("Range mes sprites");
      await sends(
        page,
        () => button(page, "Décrire").click(),
        "fixture: agent soul write --prompt=Range mes sprites",
      );
    },
  ],
  [
    "la barre de l'âme passe à la ligne dans une fenêtre étroite",
    async (page) => {
      await page.setViewportSize({ width: 720, height: 900 });
      await open(page, "ModeAgents");
      await button(page, "Enregistrer").waitFor({ state: "visible" });
      await rowsKeepApart(page, "[data-fid=agent-soul-bar] > *");
      const right = await button(page, "Enregistrer").evaluate(
        (save) => save.getBoundingClientRect().right,
      );
      if (right > 720) {
        throw new Error(`Enregistrer finit à ${right} px`);
      }
    },
  ],
  [
    "le nouvel agent garde ses rangées séparées dans une fenêtre étroite",
    async (page) => {
      await page.setViewportSize({ width: 360, height: 800 });
      await open(page, "AgentNouveau");
      await dialog(page).getByText("imagebank", { exact: true }).first().waitFor();
      await rowsKeepApart(page, "[role=dialog] dt, [role=dialog] dd > *");
    },
  ],
  [
    "sur une colonne, la liste mène à l'agent et l'agent ramène à la liste",
    async (page) => {
      await page.setViewportSize({ width: 360, height: 800 });
      await open(page, "ModeAgents");
      const search = page.getByLabel("Chercher un agent");
      await button(page, "Revenir à la liste des agents").click();
      await search.waitFor({ state: "visible" });
      await page.locator("[data-fid=agent-detail]").waitFor({ state: "hidden" });
      await page
        .getByRole("complementary", { name: "Tes agents" })
        .getByRole("button", { name: /Rin/ })
        .first()
        .click();
      await page.locator("[data-fid=agent-detail]").waitFor({ state: "visible" });
      await search.waitFor({ state: "hidden" });
    },
  ],
  [
    "le nouvel agent n'annonce aucune absence tant que les listes se lisent",
    async (page) => {
      await open(page, "AgentNouveau&held=mcp");
      await dialog(page).getByText("Chargement…", { exact: true }).first().waitFor();
      if (
        await dialog(page)
          .getByText(/Aucun serveur MCP|Aucune passerelle/)
          .count()
      ) {
        throw new Error("une absence est annoncée avant la lecture");
      }
    },
  ],
  [
    "changer la visibilité des sessions envoie privacy set avec la valeur choisie",
    async (page) => {
      await open(page, "ReglagesConfidentialite");
      await sends(
        page,
        () => page.getByRole("radio", { name: "Projet", exact: true }).click(),
        "privacy set",
        "--sessions=project",
      );
    },
  ],
  [
    "un refus de privacy set remet l'ancienne valeur et l'explique",
    async (page) => {
      await open(page, "ReglagesConfidentialite");
      const moi = page.getByRole("radio", { name: "Moi", exact: true });
      const projet = page.getByRole("radio", { name: "Projet", exact: true });
      await moi.waitFor({ state: "visible" });
      await sends(page, () => projet.click(), "privacy set", "--sessions=project");
      await page
        .getByText(/^Le daemon a reçu la commande mais n.a pas pu l.exécuter/)
        .first()
        .waitFor({ state: "visible" });
      if (!(await moi.isChecked()) || (await projet.isChecked())) {
        throw new Error("la visibilité refusée reste affichée à la nouvelle valeur");
      }
    },
  ],
  [
    "retirer un partage demande une confirmation avant privacy unshare",
    async (page) => {
      await open(page, "ReglagesConfidentialite");
      const sent = sentCommands(page, "privacy unshare");
      await page
        .getByRole("button", { name: /^Retirer/ })
        .first()
        .click();
      const confirm = page.getByRole("button", { name: /^Confirmer/ }).first();
      await confirm.waitFor({ state: "visible" });
      if (sent.length > 0) {
        throw new Error("un partage est retiré avant confirmation");
      }
      await sends(page, () => confirm.click(), "privacy unshare", "session-inventaire");
    },
  ],
  [
    "le lien Approbations et budgets du pied ouvre ses réglages",
    async (page) => {
      await open(page, "ReglagesConfidentialite");
      const footer = page.getByText("Ces réglages ne touchent", { exact: false }).first();
      await footer.getByRole("button", { name: "Approbations et budgets", exact: true }).click();
      await page
        .locator("[aria-current]")
        .filter({ hasText: "Approbations et budgets" })
        .first()
        .waitFor();
    },
  ],
  [
    "le lien Mes connexions du pied ouvre ses réglages",
    async (page) => {
      await open(page, "ReglagesConfidentialite");
      const footer = page.getByText("Ces réglages ne touchent", { exact: false }).first();
      await footer.getByRole("button", { name: "Mes connexions", exact: true }).click();
      await page.locator("[aria-current]").filter({ hasText: "Mes connexions" }).first().waitFor();
    },
  ],
  [
    "installer le plugin d'un éditeur envoie editor install",
    async (page) => {
      await open(page, "ReglagesEditeurs");
      await sends(
        page,
        () => page.getByRole("button", { name: "Installer", exact: true }).click(),
        "editor install",
        "jetbrains",
      );
    },
  ],
  [
    "le menu d'un éditeur ne change rien avant son choix",
    async (page) => {
      await open(page, "ReglagesEditeurs");
      const sent = sentCommands(page, "editor set");
      await page.getByRole("button", { name: "Actions de Cursor", exact: true }).click();
      const choose = page.getByRole("button", {
        name: "Utiliser pour ouvrir les fichiers",
        exact: true,
      });
      await choose.waitFor({ state: "visible" });
      if (sent.length > 0) {
        throw new Error("ouvrir le menu change déjà l'éditeur par défaut");
      }
      await sends(page, () => choose.click(), "editor set", "--open-with=cursor");
    },
  ],
  [
    "un refus de editor set remet l'interrupteur et l'explique",
    async (page) => {
      await open(page, "ReglagesEditeurs");
      const diffs = page.getByRole("switch", { name: "Diffs en ligne", exact: true });
      await sends(page, () => diffs.click(), "editor set", "--inline-diffs=false");
      await page
        .getByText(/^Le daemon a reçu la commande mais n.a pas pu l.exécuter/)
        .first()
        .waitFor({ state: "visible" });
      if (!(await diffs.isChecked())) {
        throw new Error("le réglage refusé reste affiché à la nouvelle valeur");
      }
    },
  ],
  [
    "copier la configuration de Neovim la met dans le presse-papiers",
    async (page) => {
      await page.context().grantPermissions(["clipboard-read", "clipboard-write"]);
      await open(page, "ReglagesEditeurs");
      await page.getByRole("button", { name: "Copier", exact: true }).click();
      await page.getByText("Copié", { exact: true }).waitFor({ state: "visible" });
      const copied = await page.evaluate(() => navigator.clipboard.readText());
      if (copied !== "herrscher.nvim") {
        throw new Error(`le presse-papiers contient ${copied}`);
      }
    },
  ],
  [
    "changer le mode du pilote envoie surface set",
    async (page) => {
      await open(page, "ReglagesSurfaces");
      const drive = page.getByRole("group", { name: "L’agent pilote le navigateur", exact: true });
      await sends(
        page,
        () => drive.getByRole("radio", { name: "Toujours", exact: true }).click(),
        "surface set",
        "--drive=always",
      );
    },
  ],
  [
    "un refus de surface set remet le mode d'origine et l'explique",
    async (page) => {
      await open(page, "ReglagesSurfacesRefuse");
      const drive = page.getByRole("group", { name: "L’agent pilote le navigateur", exact: true });
      await drive.getByRole("radio", { name: "Toujours", exact: true }).click();
      await page
        .getByText(/^Le daemon a reçu la commande mais n.a pas pu l.exécuter/)
        .first()
        .waitFor({ state: "visible" });
      if (!(await drive.getByRole("radio", { name: "Demander", exact: true }).isChecked())) {
        throw new Error("le mode refusé n'est pas revenu à Demander");
      }
    },
  ],
  [
    "ajouter puis retirer un domaine envoie les deux commandes",
    async (page) => {
      await open(page, "ReglagesSurfaces");
      await button(page, "Ajouter un domaine").click();
      await page.getByLabel("Motif du domaine", { exact: true }).fill("exemple.fr");
      await sends(
        page,
        () => page.getByRole("button", { name: "Ajouter", exact: true }).first().click(),
        "surface domain add",
        "--pattern=exemple.fr",
      );
      await sends(
        page,
        async () => {
          const before = await page.getByText("Moteur", { exact: true }).boundingBox();
          await button(page, "localhost").click();
          await button(page, "Retirer").waitFor();
          const after = await page.getByText("Moteur", { exact: true }).boundingBox();
          if (before?.y !== after?.y) {
            throw new Error("le menu d’un domaine fait défiler la carte");
          }
          await button(page, "Retirer").click();
        },
        "surface domain remove",
        "--pattern=localhost",
      );
    },
  ],
  [
    "un domaine déjà autorisé est refusé sans envoyer de commande",
    async (page) => {
      await open(page, "ReglagesSurfaces");
      const sent = sentCommands(page, "surface domain add");
      await button(page, "Ajouter un domaine").click();
      await page.getByLabel("Motif du domaine", { exact: true }).fill("localhost");
      await seen(page, "Ce domaine est déjà autorisé.");
      if (
        !(await page.getByRole("button", { name: "Ajouter", exact: true }).first().isDisabled())
      ) {
        throw new Error("le bouton Ajouter reste actif pour un domaine déjà autorisé");
      }
      if (sent.length > 0) {
        throw new Error("un domaine déjà autorisé a été envoyé au démon");
      }
    },
  ],
  [
    "ajouter l'émulateur Android envoie surface device add",
    async (page) => {
      await open(page, "ReglagesSurfaces");
      await sends(
        page,
        () => button(page, "Ajouter").click(),
        "surface device add",
        "--id=android-emulator",
      );
    },
  ],
  [
    "le premier lancement change d'étape au clic et au pied, et Retour attend la deuxième",
    async (page) => {
      await open(page, "ConnexionDepuisLeDebut");
      await seen(page, "Étape 1 sur 5");
      if (await button(page, "Retour").isEnabled()) {
        throw new Error("Retour répond sur la première étape");
      }
      await button(page, "Continuer").click();
      await seen(page, "Étape 2 sur 5");
      await page.getByRole("button", { name: /^4 Forge/ }).click();
      await seen(page, "Étape 4 sur 5");
      await button(page, "Retour").click();
      await seen(page, "Étape 3 sur 5");
    },
  ],
  [
    "Entrée continue le premier lancement, sauf depuis un bouton ou un dialogue",
    async (page) => {
      await open(page, "Connexion");
      await button(page, "Rechercher").focus();
      await page.keyboard.press("Enter");
      await seen(page, "Étape 2 sur 5");
      await page.getByRole("radio", { name: "Clé API", exact: true }).click();
      await button(page, "Ajouter une clé").click();
      await dialog(page).getByLabel("Clé API", { exact: true }).focus();
      await page.keyboard.press("Enter");
      await seen(page, "Étape 2 sur 5");
      await page.keyboard.press("Escape");
      await dialog(page).waitFor({ state: "detached" });
      await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
      await page.keyboard.press("Enter");
      await seen(page, "Étape 3 sur 5");
    },
  ],
  [
    "installer et connecter depuis le premier lancement partent au daemon",
    async (page) => {
      await open(page, "Connexion");
      await sends(
        page,
        () => button(page, "Installer, Grok CLI").click(),
        "provider install",
        "--name=grok",
      );
      await sends(
        page,
        () => button(page, "Se connecter avec Claude").click(),
        "provider login",
        "--name=claude",
      );
      await sends(
        page,
        () => button(page, "Se connecter, Cursor Agent").click(),
        "provider login",
        "--name=cursor",
      );
      if ((await dialog(page).count()) > 0) {
        throw new Error("un dialogue s'ouvre alors que le daemon sait installer et connecter");
      }
    },
  ],
  [
    "choisir la clé API remplace la connexion et enregistre la variable du provider",
    async (page) => {
      await open(page, "Connexion");
      await page.getByRole("radio", { name: "Clé API", exact: true }).click();
      if ((await button(page, "Se connecter avec Claude").count()) > 0) {
        throw new Error("la connexion par abonnement reste proposée avec la clé API");
      }
      await button(page, "Ajouter une clé").click();
      await dialog(page).getByLabel("Clé API", { exact: true }).fill("sk-ant-demo");
      await sends(
        page,
        () => button(page, "Enregistrer la clé").click(),
        "env set",
        "ANTHROPIC_API_KEY",
        "sk-ant-demo",
      );
    },
  ],
  [
    "un refus du daemon se dit sur la ligne du provider et pas ailleurs",
    async (page) => {
      await open(page, "ConnexionRefusee");
      const card = page.locator('[data-fid="firstrun-providers"]');
      await button(page, "Installer, Grok CLI").click();
      await card.getByRole("alert").first().waitFor({ state: "visible" });
      const [refusal, grok, gemini] = await Promise.all([
        card.getByRole("alert").first().boundingBox(),
        page.locator('[data-fid="connect-grok"]').boundingBox(),
        page.locator('[data-fid="connect-gemini"]').boundingBox(),
      ]);
      if (refusal === null || grok === null || gemini === null) {
        throw new Error("le refus ou les lignes voisines sont absents de l'écran");
      }
      if (refusal.y < grok.y + grok.height - 1 || refusal.y + refusal.height > gemini.y + 1) {
        throw new Error("le refus de Grok CLI n'est pas sous sa ligne");
      }
      await page.getByRole("switch", { name: "Activer Ollama", exact: true }).click();
      await card.getByRole("alert").nth(1).waitFor({ state: "visible" });
      if (!(await page.getByRole("switch", { name: "Activer Ollama" }).isChecked())) {
        throw new Error("l'interrupteur d'Ollama feint une réussite");
      }
    },
  ],
  [
    "sans commande du daemon, installer et connecter donnent la commande à copier",
    async (page) => {
      await open(page, "ConnexionACopier");
      await button(page, "Installer, Grok CLI").click();
      await seen(page, "npm install -g @xai/grok-cli");
      await redetectCloses(page);
      await button(page, "Se connecter avec Claude").click();
      await seen(page, "claude login");
    },
  ],
  [
    "une installation finie se voit sans rien relancer",
    async (page) => {
      await open(page, "ConnexionAboutie");
      await seen(page, "4 détectés, 1 en cours, 2 à installer");
      await page.evaluate(() => dispatchEvent(new Event("fixture-release")));
      await seen(page, "5 détectés, 0 en cours, 2 à installer");
      if ((await page.getByRole("progressbar").count()) > 0) {
        throw new Error("la barre d'une installation finie reste à l'écran");
      }
    },
  ],
  [
    "Rechercher relance la détection, et rien ne la relance tout seul",
    async (page) => {
      await open(page, "ConnexionARelancer");
      await page.evaluate(() => dispatchEvent(new Event("fixture-release")));
      await page.waitForTimeout(6000);
      const connected = page.getByText("connecté", { exact: true });
      if ((await connected.count()) > 0) {
        throw new Error("la détection repart sans demande");
      }
      await button(page, "Rechercher").click();
      await connected.waitFor({ state: "visible", timeout: 1500 });
    },
  ],
  [
    "une connexion finie dans le navigateur revient toute seule à l'écran",
    async (page) => {
      await open(page, "ConnexionARelancer");
      await button(page, "Se connecter avec Claude").click();
      await page.evaluate(() => dispatchEvent(new Event("fixture-release")));
      await seen(page, "connecté");
    },
  ],
  [
    "une installation sans mesure n'annonce pas de part, et son journal reste du texte",
    async (page) => {
      await open(page, "ConnexionSansMesure");
      const bar = page.getByRole("progressbar");
      if ((await bar.getAttribute("aria-valuenow")) !== null) {
        throw new Error("une installation sans mesure annonce une part");
      }
      await seen(page, "npm error <b>EACCES</b>: permission denied");
    },
  ],
  [
    "les étapes passerelles et forge mènent à leurs réglages",
    async (page) => {
      for (const [step, settings] of [
        [/^3 Passerelles/, "Passerelles"],
        [/^4 Forge/, "Forges"],
      ] as const) {
        await open(page, "Connexion");
        await page.getByRole("button", { name: step }).click();
        await page
          .locator("main")
          .getByRole("button", { name: /réglages/i })
          .click();
        await page.getByRole("heading", { name: settings, exact: true }).first().waitFor();
      }
    },
  ],
  [
    "le premier lancement tient à toutes les largeurs",
    async (page) => {
      await settingsPageFits(page, "Connexion", "firstrun-", '[data-fid="firstrun-providers"]');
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

const wanted = process.env.FIDELITY_JOURNEYS ?? "";
const walked = journeys.filter(([name]) => name.includes(wanted));
const browser = await chromium.launch();
let failing = 0;
try {
  for (const [name, walk] of walked) {
    const failure = await failureOf(browser, walk);
    if (failure !== null) {
      failing += 1;
      console.error(`${name}\n  ${failure}`);
    }
  }
} finally {
  await browser.close();
}
console.log(`${walked.length} parcours, ${failing} en échec`);
process.exitCode = failing === 0 ? 0 : 1;
