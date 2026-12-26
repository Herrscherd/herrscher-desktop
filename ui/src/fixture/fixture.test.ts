import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { followEvents, runCommand, startDaemon } from "../daemon";
import { parseAccountFallback } from "../model/accountFallback";
import { agentTabs } from "../model/agentTabs";
import { pickAvatarFile } from "../model/avatarFile";
import { brandMarkOf } from "../model/brandMark";
import type { UIBundle } from "../model/contributions";
import { parseHealth } from "../model/health";
import { parseModelList } from "../model/models";
import { readProfile } from "../model/profile";
import { parseRevisionRead } from "../model/profileSync";
import { parseUsageLimits } from "../model/providers";
import { buildSettings } from "../model/registry";
import { parseDailySpend, spendSince } from "../model/spend";
import { isPlainSvg } from "../model/svgPlain";
import { elapsedSince } from "../model/time";
import type { ZoomLevel } from "../model/zoom";
import type { SessionRow } from "../protocol/types";
import { validateSessionRow } from "../protocol/validators";
import { hiddenAppIds } from "./apps";
import { clockStoppedAt } from "./clock";
import { loadFixture } from "./gate";
import { acceptZoom, currentFixture, fixtureOf } from "./mode";
import { fixtureScreens } from "./screens";

const bridge = vi.hoisted(() => ({
  commands: {
    daemonCommand: vi.fn(async () => ({ kind: "done", text: "[]", notice: null, output: null })),
    daemonStart: vi.fn(async () => null),
    daemonEvents: vi.fn(),
    daemonEventsStop: vi.fn(),
    openExternal: vi.fn(),
    openInEditor: vi.fn(),
    attachFiles: vi.fn(),
    handOverFiles: vi.fn(),
    discardFiles: vi.fn(),
    imageFiles: vi.fn(),
    pickAvatarFile: vi.fn(),
  },
}));

vi.mock("../bridge/commands", () => bridge);
vi.mock("../bridge/channel", () => ({ Channel: class {} }));

function daemonCalls(): unknown[][] {
  return Object.values(bridge.commands).flatMap((command) => command.mock.calls);
}

const providers = fixtureScreens.ReglagesProviders;
const fleet = fixtureScreens.Flotte;

function replyOf(key: string): string {
  const text = providers?.replies[key];
  if (text === undefined) {
    throw new Error(`pas de réponse pour ${key}`);
  }
  return text;
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  for (const command of Object.values(bridge.commands)) {
    command.mockClear();
  }
});

function enterFidelityFixture(): void {
  vi.stubEnv("MODE", "fidelity");
  vi.stubGlobal("location", { search: "?fixture=ReglagesProviders" });
}

describe("sélection de la fixture", () => {
  it("ne choisit aucune fixture sans paramètre", () => {
    expect(fixtureOf("")).toBeNull();
  });

  it("ne choisit aucune fixture pour un nom inconnu", () => {
    expect(fixtureOf("?fixture=Inconnu")).toBeNull();
    expect(fixtureOf("?fixture=constructor")).toBeNull();
  });

  it("choisit l'écran ReglagesProviders et ses réglages", () => {
    expect(fixtureOf("?fixture=ReglagesProviders")).toBe(providers);
    expect(providers).toMatchObject({ kind: "section", section: "providers" });
  });

  it("choisit l'écran Flotte, ouvert sur la vue de flotte", () => {
    expect(fixtureOf("?fixture=Flotte")).toBe(fleet);
    expect(fleet).toMatchObject({ kind: "view", view: "fleet" });
  });
});

describe("fixtures de la Revue", () => {
  it("choisit ReviewLongBranch, dont la branche dépasse la largeur du pied", () => {
    const longBranch = fixtureScreens.ReviewLongBranch;
    expect(fixtureOf("?fixture=ReviewLongBranch")).toBe(longBranch);
    const git = JSON.parse(longBranch?.replies["session git --name=hr-286 --json"] ?? "{}");
    expect(git.branch.length).toBeGreaterThan(60);
  });

  it("choisit ReviewGitUnavailable, sans aucune réponse à session git", () => {
    const unavailable = fixtureScreens.ReviewGitUnavailable;
    expect(fixtureOf("?fixture=ReviewGitUnavailable")).toBe(unavailable);
    expect(unavailable?.replies).not.toHaveProperty(["session git --name=hr-286 --json"]);
  });
});

describe("écrans de démonstration des pages", () => {
  const shown = new Set(
    Object.values(fixtureScreens).flatMap((screen) =>
      screen.kind === "section" ? [screen.section] : [],
    ),
  );
  const sections = buildSettings([]).flatMap((group) => group.sections.map(({ id }) => id));

  it.each(sections)("montre la page de réglages %s", (section) => {
    expect(shown).toContain(section);
  });

  it("n'ouvre que des pages de réglages qui existent", () => {
    const opened = Object.values(fixtureScreens).flatMap((screen) =>
      screen.kind === "section" ? [screen.section] : [],
    );
    expect(opened.filter((section) => !sections.includes(section))).toEqual([]);
  });

  it.each(agentTabs)("montre l'onglet d'agent %s", (tab) => {
    const opened = Object.values(fixtureScreens).map((screen) => screen.overlay?.agentTab);
    expect(opened).toContain(tab);
  });

  it("montre le premier lancement et la palette", () => {
    expect(fixtureScreens.PremierLancement).toMatchObject({ kind: "view", view: "firstRun" });
    expect(fixtureScreens.Palette?.overlay?.palette).toBe(true);
  });
});

describe("dépense de la flotte de démonstration", () => {
  const spend = parseDailySpend(fleet?.replies["usage --range=24h --json"] ?? "");
  const total = (costs: number[]) => costs.reduce((sum, cost) => sum + cost, 0);

  it("répartit le même total de 24 heures par tranche et par compte", () => {
    expect(spend?.cost).toBe(13.46);
    expect(total(spend?.buckets.map(({ cost }) => cost) ?? [])).toBeCloseTo(13.46);
    expect(total(spend?.accounts.map(({ cost }) => cost) ?? [])).toBeCloseTo(13.46);
  });

  it("dépense aujourd'hui ce que les sessions affichent, à Paris comme en UTC", () => {
    const rows: SessionRow[] = JSON.parse(fleet?.replies["session list --json"] ?? "[]");
    const roots = rows.filter((row) => row.parent === "").map((row) => row.usage?.cost ?? 0);
    expect(total(roots)).toBeCloseTo(6.42);
    for (const midnight of ["2026-12-16T00:00:00+01:00", "2026-12-16T00:00:00Z"]) {
      expect(spendSince(spend?.buckets ?? [], Date.parse(midnight)), midnight).toBeCloseTo(6.42);
    }
  });
});

describe("horloge de la fixture", () => {
  const now = Date.parse("2026-12-16T14:08:40Z");
  const StoppedDate = clockStoppedAt(now, Date);

  it("fige l'heure courante", () => {
    expect(StoppedDate.now()).toBe(now);
    expect(new StoppedDate().getTime()).toBe(now);
  });

  it("garde les dates données", () => {
    expect(new StoppedDate("2026-01-02T03:04:05Z").toISOString()).toBe("2026-01-02T03:04:05.000Z");
    expect(StoppedDate.parse("1970-01-01T00:00:01Z")).toBe(1000);
  });
});

describe("zoom de la fixture", () => {
  it("accepte un niveau de zoom valide", async () => {
    expect(await acceptZoom(100)).toBe(true);
  });

  it("refuse un niveau nul, même si l'appelant l'envoie", async () => {
    expect(await acceptZoom(0 as ZoomLevel)).toBe(false);
  });
});

describe("garde du mode fidelity", () => {
  it("ignore la fixture hors mode fidelity, même dans l'URL", () => {
    vi.stubEnv("MODE", "production");
    vi.stubGlobal("location", { search: "?fixture=ReglagesProviders" });
    expect(currentFixture()).toBeNull();
  });

  it("choisit la fixture en mode fidelity", () => {
    enterFidelityFixture();
    expect(currentFixture()).toBe(providers);
  });

  it("ne charge le module de fixture que hors production, jamais par défaut", async () => {
    vi.stubEnv("MODE", "production");
    vi.stubGlobal("location", { search: "?fixture=ReglagesProviders" });
    expect(await loadFixture()).toBeNull();
  });
});

describe("réponses de la fixture ReglagesProviders", () => {
  it("donne un état de santé avec les fournisseurs de la maquette", () => {
    const health = parseHealth(replyOf("health --json"));
    expect(health?.checks.map((check) => check.name)).toContain("cursor");
    expect(health?.checks).toHaveLength(13);
  });

  it("donne le profil de la maquette : thème sombre, accent indigo, densité confortable", () => {
    const profileText = parseRevisionRead(replyOf("ui prefs get --revision --json"))?.profileText;
    const { profile } = readProfile(profileText ?? "");
    expect(profile.theme).toBe("dark");
    expect(profile.appearance).toEqual({ density: "comfortable", accent: "indigo" });
  });

  it("donne deux comptes Claude avec leur quota", () => {
    const limits = parseUsageLimits(replyOf("usage --json"));
    expect(limits?.map((limit) => limit.account)).toEqual(["Personnel", "VSK Studio"]);
  });

  it("donne les quatre modèles Claude de la maquette", () => {
    const models = parseModelList(replyOf("models list --json"));
    expect(models?.map((model) => model.label)).toEqual([
      "Opus 5.5",
      "Sonnet 5.5",
      "Haiku 5.5",
      "Fable 5.2",
    ]);
  });

  it("active le repli entre comptes", () => {
    expect(parseAccountFallback(replyOf("config get --key=accounts.fallback"))).toBe(true);
  });
});

describe("runCommand en mode fixture", () => {
  it("répond depuis la fixture sans appeler le daemon", async () => {
    enterFidelityFixture();
    const outcome = await runCommand(["usage", "--json"], "fr");
    expect(outcome).toEqual({
      ok: true,
      reply: { kind: "done", text: replyOf("usage --json"), notice: null, output: null },
    });
    expect(daemonCalls()).toEqual([]);
  });

  it("refuse une commande absente de la fixture, en la nommant et en la signalant", async () => {
    enterFidelityFixture();
    const signalled = vi.spyOn(console, "error").mockImplementation(() => undefined);
    const outcome = await runCommand(["daemon", "stop"], "fr");
    expect(outcome).toEqual({
      ok: true,
      reply: { kind: "refused", reason: "fixture: daemon stop", notice: null },
    });
    expect(signalled).toHaveBeenCalledWith("fixture: daemon stop");
    expect(daemonCalls()).toEqual([]);
    signalled.mockRestore();
  });

  it("refuse sans signaler la commande que l'écran déclare refusée", async () => {
    vi.stubEnv("MODE", "fidelity");
    vi.stubGlobal("location", { search: "?fixture=ReviewGitUnavailable" });
    const signalled = vi.spyOn(console, "error").mockImplementation(() => undefined);
    const outcome = await runCommand(["session", "git", "--name=hr-286", "--json"], "fr");
    expect(outcome).toMatchObject({ reply: { kind: "refused" } });
    expect(signalled).not.toHaveBeenCalled();
    signalled.mockRestore();
  });

  it("appelle le daemon hors fixture", async () => {
    vi.stubGlobal("location", { search: "" });
    await runCommand(["usage", "--json"], "fr");
    expect(bridge.commands.daemonCommand).toHaveBeenCalledWith(["usage", "--json"], "fr");
  });
});

describe("startDaemon et followEvents en mode fixture", () => {
  beforeEach(() => {
    enterFidelityFixture();
  });

  it("startDaemon répond ok sans appeler le daemon", async () => {
    expect(await startDaemon()).toEqual({ ok: true });
    expect(daemonCalls()).toEqual([]);
  });

  it("followEvents n'appelle pas le daemon et stop() résout true", async () => {
    const follow = followEvents(null, () => undefined);
    await expect(follow.stop()).resolves.toBe(true);
    expect(daemonCalls()).toEqual([]);
  });
});

describe("choix d'une image d'agent en mode fixture", () => {
  it("rend aucun fichier sans ouvrir la fenêtre de choix", async () => {
    enterFidelityFixture();
    expect(await pickAvatarFile("Choisir une image", "Images")).toEqual({ ok: true, file: null });
    expect(daemonCalls()).toEqual([]);
  });
});

describe("sidebar de la revue Revue.dc.html en fixture", () => {
  function sessionListOf(reply: string | undefined): SessionRow[] {
    if (reply === undefined) {
      throw new Error("pas de session list pour cet écran");
    }
    return JSON.parse(reply) as SessionRow[];
  }

  function rowsOf(reply: string | undefined): Map<string, SessionRow> {
    return new Map(sessionListOf(reply).map((row) => [row.name, row]));
  }

  function bundlesOf(reply: string | undefined): UIBundle[] {
    if (reply === undefined) {
      throw new Error("pas de contributions pour cet écran");
    }
    return JSON.parse(reply) as UIBundle[];
  }

  it("pose PR, passerelles et agents de la maquette sur la flotte", () => {
    const rows = rowsOf(fixtureScreens.Flotte?.replies["session list --json"]);
    expect(rows.get("hr-286")?.pullRequest?.number).toBe(286);
    expect(rows.get("migration-etat-daemon")).toMatchObject({
      agent: "codex",
      pullRequest: { number: 279 },
    });
    expect(rows.get("premier-run-banc-memoire")).toMatchObject({
      agent: "antigravity",
      pullRequest: { number: 275 },
    });
    expect(rows.get("synchro-studio-roblox")?.gateways).toEqual(["telegram"]);
    expect(rows.get("clippy-vogt-interface")).toMatchObject({
      agent: "codex",
      gateways: ["discord"],
    });
    expect(rows.get("historique-conversations")?.gateways).toEqual(["discord"]);
    expect(rows.get("mesure-jetons-contexte")?.agent).toBe("grok");
    expect(rows.get("modeles-3d-chapeaux")?.agent).toBe("cursor");
  });

  it("pose l'issue et les checks de la maquette sur la flotte", () => {
    const rows = rowsOf(fixtureScreens.Flotte?.replies["session list --json"]);
    expect(rows.get("hr-286")).toMatchObject({
      issue: { number: 276, checked: 3, total: 8 },
      pullRequest: { number: 286, checks: "passed" },
    });
    expect(rows.get("clippy-vogt-interface")?.pullRequest).toMatchObject({ checks: "failed" });
  });

  it("pose la PR en cours et son issue sur l'écran EtatEnCours", () => {
    const rows = rowsOf(fixtureScreens.EtatEnCours?.replies["session list --json"]);
    expect(rows.get("hr-286")).toMatchObject({
      issue: { number: 276, checked: 3, total: 8 },
      pullRequest: { number: 286, checks: "pending" },
    });
    const checks = JSON.parse(
      fixtureScreens.EtatEnCours?.replies["session pr checks --name=hr-286 --json"] ?? "[]",
    ) as { status: string }[];
    expect(checks.map((check) => check.status)).toEqual(["completed", "in_progress", "queued"]);
  });

  it("sert à ReviewFooter les mêmes sessions qu'à ReviewOpen", () => {
    const open = rowsOf(fixtureScreens.ReviewOpen?.replies["session list --json"]);
    const footer = rowsOf(fixtureScreens.ReviewFooter?.replies["session list --json"]);
    expect([...footer.keys()]).toEqual([...open.keys()]);
    for (const [name, row] of open) {
      expect(footer.get(name)?.pullRequest ?? null, name).toEqual(row.pullRequest ?? null);
    }
  });

  it("sert des sessions que le validateur généré accepte", () => {
    for (const [screen, fixture] of Object.entries(fixtureScreens)) {
      const reply = fixture.replies["session list --json"];
      if (reply === undefined) {
        continue;
      }
      for (const row of sessionListOf(reply)) {
        expect(validateSessionRow(row), `${screen}: ${row.name}`).toBe(true);
      }
    }
  });

  it("ne sert à ModeRevue que des sessions de ReviewOpen, dans la liste et dans l'aperçu", () => {
    const openNames = new Set(
      rowsOf(fixtureScreens.ReviewOpen?.replies["session list --json"]).keys(),
    );
    const queueNames = sessionListOf(fixtureScreens.ModeRevue?.replies["session list --json"]).map(
      (row) => row.name,
    );
    const overviewNames = (
      JSON.parse(fixtureScreens.ModeRevue?.replies["session overview"] ?? "[]") as {
        name: string;
      }[]
    ).map((row) => row.name);
    for (const name of [...queueNames, ...overviewNames]) {
      expect(openNames.has(name), name).toBe(true);
    }
  });

  it("garde la session relue, avec sa branche et sa PR de ReviewOpen, comme seule ligne de ModeRevue", () => {
    const openRows = rowsOf(fixtureScreens.ReviewOpen?.replies["session list --json"]);
    const rows = sessionListOf(fixtureScreens.ModeRevue?.replies["session list --json"]);
    expect(rows.map((row) => row.name)).toEqual(["hr-286"]);
    expect(rows[0]?.agent).toBe("");
    expect(rows[0]?.branch).toBe(openRows.get("hr-286")?.branch);
    expect(rows[0]?.pullRequest).toEqual(openRows.get("hr-286")?.pullRequest);
    expect(rows[0]?.pullRequest?.number).toBe(286);
  });

  it("date la dernière activité de chaque session de la flotte comme la maquette Flotte", () => {
    const served = JSON.parse(
      fixtureScreens.Flotte?.replies["usage --range=24h --json"] ?? "{}",
    ) as { at: string };
    const now = Date.parse(served.at);
    const overviews = JSON.parse(fixtureScreens.Flotte?.replies["session overview"] ?? "[]") as {
      name: string;
      last_ts: string;
    }[];
    const ages = new Map(overviews.map((row) => [row.name, now - Date.parse(row.last_ts)]));
    expect(ages.get("hr-286")).toBe(40_000);
    expect(elapsedSince(now - 40_000, now)).toEqual({ unit: "seconds", count: 40 });
    expect(ages.get("migration-etat-daemon")).toBe(12 * 60_000);
    expect(ages.get("synchro-studio-roblox")).toBe(6 * 60_000);
    expect(ages.get("mesure-jetons-contexte")).toBe(53 * 60_000);
    expect(ages.get("premier-run-banc-memoire")).toBe(60 * 60_000);
    expect(ages.get("modeles-3d-chapeaux")).toBe(18 * 60 * 60_000);
    const historyAge = ages.get("historique-conversations");
    expect(historyAge).toBe(22 * 60 * 60_000);
    expect(elapsedSince(now - (historyAge ?? 0), now)).toEqual({ unit: "yesterday" });
  });

  it("trouve une marque pour chaque agent et chaque passerelle de la flotte", () => {
    const bundles = bundlesOf(fixtureScreens.Flotte?.replies["ui contributions --json"]);
    for (const kind of [
      "claude",
      "codex",
      "antigravity",
      "grok",
      "cursor",
      "discord",
      "telegram",
    ]) {
      expect(brandMarkOf(bundles, kind), kind).not.toBeNull();
    }
  });

  it("donne une icône de rail et une marque lisibles aux apps du sélecteur", () => {
    const bundles = bundlesOf(fixtureScreens.SurfacePicker?.replies["ui contributions --json"]);
    for (const kind of ["mail", "calendar", "linear", "notion", "discord"]) {
      expect(brandMarkOf(bundles, kind), kind).not.toBeNull();
    }
    for (const kind of hiddenAppIds) {
      const [icon] = Object.values(bundles.find((bundle) => bundle.kind === kind)?.icons ?? {});
      expect(isPlainSvg(icon ?? ""), kind).toBe(true);
    }
  });
});
