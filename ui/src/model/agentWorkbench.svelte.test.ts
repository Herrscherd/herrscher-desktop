import { flushSync } from "svelte";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { agentProfile } from "../../test/agents";
import type { CommandOutcome } from "../daemon";
import type { AgentProfile } from "./agentProfile";
import { AgentWorkbench, type PendingProfile } from "./agentWorkbench.svelte";
import { AgentDrafts } from "./profileDraft.svelte";

const daemon = vi.hoisted(() => ({ runCommand: vi.fn() }));

vi.mock("../daemon", async (original) => ({
  ...(await original<typeof import("../daemon")>()),
  ...daemon,
}));

type Changes = Partial<PendingProfile["values"]>;
type Write = (agent: AgentProfile, option: (name: string) => string) => void;

const writes: Record<string, Write> = {
  "set-color": (agent, option) => {
    agent.color = option("value");
  },
  "set-description": (agent, option) => {
    agent.description = option("value");
  },
  "set-host": (agent, option) => {
    agent.host = option("value");
  },
  "set-soul": (agent, option) => {
    agent.soul = option("soul");
  },
  "set-bot-identity": (agent, option) => {
    agent.botIdentities = agent.botIdentities.map((identity) => ({
      ...identity,
      push: option("value") === "on",
    }));
  },
  rename: (agent, option) => {
    agent.name = option("new-name");
  },
};

function done(value: unknown): CommandOutcome {
  return {
    ok: true,
    reply: { kind: "done", text: JSON.stringify(value), notice: null, output: null },
  };
}

function daemonWith(...agents: AgentProfile[]) {
  const written: string[] = [];
  const refusals = new Map<string, string>();
  let gate = Promise.resolve();
  let broken = false;
  daemon.runCommand.mockImplementation(async (argv: string[]): Promise<CommandOutcome> => {
    const verb = argv[1] ?? "";
    const option = (name: string) =>
      argv.find((word) => word.startsWith(`--${name}=`))?.slice(name.length + 3) ?? "";
    if (broken) {
      broken = false;
      throw new Error("liaison coupée");
    }
    if (verb === "list") {
      return done(agents);
    }
    const agent = agents.find((known) => known.name === option("name"));
    if (verb === "show") {
      return done(agent);
    }
    await gate;
    written.push(verb);
    const reason = refusals.get(verb);
    if (reason !== undefined) {
      return { ok: true, reply: { kind: "refused", reason } } as CommandOutcome;
    }
    if (agent !== undefined) {
      writes[verb]?.(agent, option);
    }
    return done({});
  });
  return {
    written,
    refuse: (verb: string, reason: string) => refusals.set(verb, reason),
    breakNext: () => {
      broken = true;
    },
    holdWrites: () => {
      let release = () => {};
      gate = new Promise((resolve) => {
        release = resolve;
      });
      return () => release();
    },
  };
}

let stop = () => {};
afterEach(() => stop());
beforeEach(() => {
  daemon.runCommand.mockReset();
});

async function settle() {
  for (let round = 0; round < 3; round += 1) {
    flushSync();
    await new Promise((resolve) => setTimeout(resolve, 0));
  }
  flushSync();
}

async function opened(name: string, drafts = new AgentDrafts()) {
  let workbench!: AgentWorkbench;
  stop = $effect.root(() => {
    workbench = new AgentWorkbench({ language: "fr", online: () => true, drafts, opened: name });
    $effect(() => {
      void workbench.pending;
    });
  });
  await settle();
  const values = () => workbench.pending?.values;
  return {
    workbench,
    values,
    change: (changes: Changes) => {
      workbench.draft?.change(changes);
      flushSync();
    },
    pick: async (next: string) => {
      workbench.pick(next);
      await settle();
    },
    save: async () => {
      const saving = workbench.save();
      await settle();
      return saving;
    },
  };
}

const rin = () => agentProfile({ name: "rin", color: "#5eead4", description: "Relit" });
const bob = () => agentProfile({ name: "bob", color: "#f0abfc", description: "Écrit" });

describe("un refus en cours de route", () => {
  async function refusedOnColor() {
    const agent = rin();
    const host = daemonWith(agent, bob());
    host.refuse("set-color", "couleur prise");
    const view = await opened("rin");
    view.change({ color: "#fca5a5", description: "Relit tout", host: "build1" });
    await view.save();
    return { agent, host, ...view };
  }

  it("sort du brouillon ce que le démon a accepté et garde le reste avec le motif", async () => {
    const { host, workbench, values } = await refusedOnColor();

    expect(host.written).toEqual(["set-description", "set-color"]);
    expect(workbench.profile.value?.description).toBe("Relit tout");
    expect(workbench.pending?.edits).toEqual([
      { kind: "field", field: "color", value: "#fca5a5" },
      { kind: "field", field: "host", value: "build1" },
    ]);
    expect(workbench.pending?.refusal).toMatchObject({
      edit: { field: "color" },
      failure: { refused: "couleur prise" },
    });
    expect(values()).toMatchObject({ color: "#fca5a5", host: "build1" });
  });

  it("montre les vraies valeurs du démon après Annuler", async () => {
    const { workbench, values } = await refusedOnColor();

    workbench.draft?.clear();
    flushSync();

    expect(values()).toMatchObject({ color: "#5eead4", description: "Relit tout", host: "" });
    expect(workbench.pending).toMatchObject({ dirty: false, refusal: null });
  });

  it("suit de nouveau le démon pour un champ accepté", async () => {
    const { agent, workbench, values } = await refusedOnColor();

    agent.description = "Changé en ligne de commande";
    await workbench.refresh();
    flushSync();

    expect(values()).toMatchObject({
      description: "Changé en ligne de commande",
      color: "#fca5a5",
    });
  });

  it("efface le motif quand le champ refusé change, pas quand un autre change", async () => {
    const { workbench, change } = await refusedOnColor();

    change({ host: "build2" });
    expect(workbench.pending?.refusal).not.toBeNull();

    change({ color: "#f0abfc" });
    expect(workbench.pending?.refusal).toBeNull();
  });
});

describe("le brouillon appartient à un agent", () => {
  it("se retrouve en revenant sur l'agent, sans toucher l'autre", async () => {
    daemonWith(rin(), bob());
    const { change, pick, values } = await opened("rin");
    change({ description: "Relit tout" });

    await pick("bob");
    expect(values()?.description).toBe("Écrit");
    change({ color: "#fca5a5" });

    await pick("rin");
    expect(values()).toMatchObject({ description: "Relit tout", color: "#5eead4" });
    await pick("bob");
    expect(values()).toMatchObject({ description: "Écrit", color: "#fca5a5" });
  });

  it("survit à la fermeture de la page", async () => {
    daemonWith(rin(), bob());
    const drafts = new AgentDrafts();
    const first = await opened("rin", drafts);
    first.change({ description: "Relit tout" });
    stop();

    const second = await opened("rin", drafts);

    expect(second.values()?.description).toBe("Relit tout");
  });

  it("suit un renommage avec ce qui a été tapé pendant l'enregistrement", async () => {
    const host = daemonWith(bob(), rin());
    const { workbench, change, save, values } = await opened("rin");
    change({ name: "rin-2" });
    const release = host.holdWrites();
    const saving = save();
    await settle();
    change({ description: "Relit tout" });

    release();
    await saving;
    await settle();

    expect(workbench.current?.name).toBe("rin-2");
    expect(values()).toMatchObject({ name: "rin-2", description: "Relit tout" });
    expect(workbench.pending?.edits).toHaveLength(1);
  });

  it("disparaît avec l'agent supprimé", async () => {
    const agents = [rin(), bob()];
    daemonWith(...agents);
    const drafts = new AgentDrafts();
    const { workbench, change } = await opened("rin", drafts);
    change({ description: "Relit tout" });

    await workbench.deleted("rin");

    expect(drafts.of("rin").touched).toBe(false);
  });
});

describe("pendant un enregistrement", () => {
  it("garde ce qui est tapé sur un champ déjà envoyé", async () => {
    const host = daemonWith(rin(), bob());
    const { workbench, change, save, values } = await opened("rin");
    change({ color: "#fca5a5", description: "Relit tout" });
    const release = host.holdWrites();
    const saving = save();
    await settle();
    change({ description: "Relit tout, vite" });

    release();
    await saving;
    await settle();

    expect(workbench.profile.value).toMatchObject({ color: "#fca5a5", description: "Relit tout" });
    expect(values()?.description).toBe("Relit tout, vite");
    expect(workbench.pending?.edits).toEqual([
      { kind: "field", field: "description", value: "Relit tout, vite" },
    ]);
  });

  it("garde ce qui est choisi dans un sélecteur comme ce qui est tapé", async () => {
    const identity = {
      gateway: "discord",
      handle: "rin",
      push: false,
      renamesPerHour: null,
      place: "",
    };
    const host = daemonWith(agentProfile({ name: "rin", botIdentities: [identity] }));
    const { change, save, values } = await opened("rin");
    const sent = {
      color: "#fca5a5",
      language: "fr",
      reply: "always",
      botPushes: { discord: true },
    } as const;
    const chosen = {
      color: "#f0abfc",
      language: "en",
      reply: "mention",
      botPushes: { discord: false },
    } as const;
    change(sent);
    const release = host.holdWrites();
    const saving = save();
    await settle();
    change(chosen);

    release();
    await saving;
    await settle();

    expect(values()).toMatchObject(chosen);
  });

  it("rend la main et garde le brouillon quand l'envoi lève une exception", async () => {
    const host = daemonWith(rin());
    const { workbench, change, save, values } = await opened("rin");
    change({ description: "Relit tout" });
    host.breakNext();

    await expect(workbench.save()).rejects.toThrow("liaison coupée");

    expect(workbench.draft?.saving).toBe(false);
    expect(values()?.description).toBe("Relit tout");
    await save();
    expect(workbench.profile.value?.description).toBe("Relit tout");
    expect(workbench.pending?.dirty).toBe(false);
  });

  it("laisse affiché l'agent choisi entre-temps, avec son brouillon et la recherche", async () => {
    const host = daemonWith(rin(), bob());
    const { workbench, change, pick, save, values } = await opened("rin");
    change({ name: "rin-2", description: "Relit tout" });
    const release = host.holdWrites();
    const saving = save();
    await settle();
    await pick("bob");
    workbench.query = "bo";
    change({ color: "#fca5a5" });

    release();
    await saving;
    await settle();

    expect(workbench.current?.name).toBe("bob");
    expect(workbench.query).toBe("bo");
    expect(values()?.color).toBe("#fca5a5");
    workbench.query = "";
    await pick("rin-2");
    expect(workbench.pending).toMatchObject({
      dirty: false,
      values: { description: "Relit tout" },
    });
  });
});

describe("un seul chemin d'enregistrement", () => {
  it("envoie ensemble le moteur, l'âme et l'image des bots", async () => {
    const identity = {
      gateway: "discord",
      handle: "rin",
      push: false,
      renamesPerHour: null,
      place: "",
    };
    const host = daemonWith(agentProfile({ name: "rin", botIdentities: [identity] }));
    const { workbench, change, save } = await opened("rin");
    change({ host: "build1", soul: "# Rin", botPushes: { discord: true } });
    expect(host.written).toEqual([]);

    await save();

    expect(host.written).toEqual(["set-host", "set-soul", "set-bot-identity"]);
    expect(workbench.pending).toMatchObject({ dirty: false, refusal: null });
    expect(workbench.profile.value).toMatchObject({
      host: "build1",
      soul: "# Rin",
      botIdentities: [{ gateway: "discord", push: true }],
    });
  });

  it("refuse d'envoyer un budget illisible", async () => {
    const host = daemonWith(rin());
    const { workbench, change, save } = await opened("rin");
    change({ sessionCost: "beaucoup" });

    await save();

    expect(host.written).toEqual([]);
    expect(workbench.pending).toMatchObject({ dirty: true, problem: "agents.problem.budget" });
  });
});
