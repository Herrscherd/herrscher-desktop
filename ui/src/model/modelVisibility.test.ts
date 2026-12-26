import { beforeEach, describe, expect, it, vi } from "vitest";
import { type CommandOutcome, runCommand } from "../daemon";
import { catalogModel } from "./modelOption.testing";
import {
  awaitsRestart,
  loadHiddenModels,
  modelVisibility,
  setModelHidden,
} from "./modelVisibility";

vi.mock("../daemon", async (original) => ({
  ...(await original<typeof import("../daemon")>()),
  runCommand: vi.fn(),
}));

function done(text: string): CommandOutcome {
  return { ok: true, reply: { kind: "done", text, notice: null, output: null } };
}

const refused: CommandOutcome = {
  ok: true,
  reply: { kind: "refused", reason: "the settings file does not set this variable", notice: null },
};

const unreachable: CommandOutcome = {
  ok: false,
  failure: { code: "daemon_unreachable", detail: "socket" },
};

const run = vi.mocked(runCommand);

beforeEach(() => {
  run.mockReset();
});

describe("liste des modèles masqués", () => {
  it("lit les identifiants séparés par des virgules", async () => {
    run.mockResolvedValue(done("HERRSCHER_MODELS_HIDDEN=a, b,"));
    expect(await loadHiddenModels("fr")).toEqual({ ok: true, value: ["a", "b"] });
  });

  it("ne sait rien de la liste quand la variable n’est pas posée", async () => {
    run.mockResolvedValue(refused);
    expect(await loadHiddenModels("fr")).toEqual({ ok: true, value: null });
  });

  it("garde les autres identifiants en masquant puis en montrant un modèle", async () => {
    run.mockResolvedValue(done("HERRSCHER_MODELS_HIDDEN=inconnu,opus"));
    await setModelHidden("fable", true, "fr");
    await setModelHidden("opus", false, "fr");
    const writes = run.mock.calls.map(([argv]) => argv).filter((argv) => argv[1] === "set");
    expect(writes).toEqual([
      ["env", "set", "--key=HERRSCHER_MODELS_HIDDEN", "--value=inconnu,opus,fable"],
      ["env", "set", "--key=HERRSCHER_MODELS_HIDDEN", "--value=inconnu"],
    ]);
  });

  it("n’écrit rien quand la liste en place ne peut pas être lue", async () => {
    run.mockResolvedValue(unreachable);
    expect(await setModelHidden("fable", true, "fr")).toMatchObject({ code: "daemon_unreachable" });
    expect(run).toHaveBeenCalledTimes(1);
  });
});

describe("modelVisibility", () => {
  const offered = catalogModel({ id: "opus", vendor: "claude" });
  const hidden = catalogModel({ id: "fable", vendor: "claude", hiddenBy: "user" });
  const retired = catalogModel({ id: "sonnet", vendor: "claude", hiddenBy: "vendor" });

  it("suit la liste écrite plutôt que le catalogue déjà chargé", () => {
    expect(modelVisibility(offered, ["opus"])).toBe("hidden");
    expect(modelVisibility(offered, null)).toBe("shown");
  });

  it("distingue un modèle masqué par le catalogue d’un modèle masqué à la main", () => {
    expect(modelVisibility(hidden, ["fable"])).toBe("hidden");
    expect(modelVisibility(hidden, [])).toBe("shown");
    expect(modelVisibility(hidden, null)).toBe("hidden");
    expect(modelVisibility(retired, [])).toBe("withheld");
  });

  it("attend un redémarrage tant que le catalogue chargé ne suit pas le choix", () => {
    expect(awaitsRestart(offered, ["opus"])).toBe(true);
    expect(awaitsRestart(hidden, [])).toBe(true);
    expect(awaitsRestart(hidden, ["fable"])).toBe(false);
    expect(awaitsRestart(retired, [])).toBe(false);
  });
});
