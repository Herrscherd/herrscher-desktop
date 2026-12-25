import { beforeEach, describe, expect, it, vi } from "vitest";
import type { CommandOutcome } from "../daemon";
import { AvatarWork } from "./avatarWork.svelte";

const mocks = vi.hoisted(() => ({ pickAvatarFile: vi.fn(), runCommand: vi.fn() }));

vi.mock("../bridge/commands", () => ({ commands: { pickAvatarFile: mocks.pickAvatarFile } }));
vi.mock("../daemon", async (original) => ({
  ...(await original<typeof import("../daemon")>()),
  runCommand: mocks.runCommand,
}));

const file = "/images/rin.png";

function done(value: unknown): CommandOutcome {
  return {
    ok: true,
    reply: { kind: "done", text: JSON.stringify(value), notice: null, output: null },
  };
}

function refused(reason: string): CommandOutcome {
  return { ok: true, reply: { kind: "refused", reason } } as CommandOutcome;
}

function workFor(name = "rin") {
  const fills: string[] = [];
  const shown = { name };
  const work = new AvatarWork("fr", () => {
    const target = shown.name;
    return { name: target, fill: (avatar) => fills.push(`${target}: ${avatar}`) };
  });
  return { work, fills, shown };
}

beforeEach(() => {
  mocks.pickAvatarFile.mockReset();
  mocks.runCommand.mockReset().mockResolvedValue(done({ value: "stored.png" }));
});

describe("choisir une image", () => {
  it("envoie au démon le chemin choisi et montre l'image rangée", async () => {
    mocks.pickAvatarFile.mockResolvedValue(file);
    const { work, fills } = workFor();

    await work.choose();

    expect(mocks.runCommand).toHaveBeenCalledExactlyOnceWith(
      ["agent", "avatar", "store", "--name=rin", `--file=${file}`, "--json"],
      "fr",
    );
    expect(fills).toEqual(["rin: stored.png"]);
    expect(work.busy).toBe(false);
    expect(work.failure).toBeNull();
  });

  it("ne change rien quand le sélecteur est annulé, pas même l'échec affiché", async () => {
    const { work, fills } = workFor();
    mocks.pickAvatarFile.mockResolvedValue(null);
    await work.choose();
    expect(work.busy).toBe(false);
    expect(work.failure).toBeNull();
    expect(mocks.runCommand).not.toHaveBeenCalled();

    mocks.runCommand.mockResolvedValue(refused("image trop lourde"));
    await work.store(file);
    await work.choose();

    expect(mocks.runCommand).toHaveBeenCalledTimes(1);
    expect(work.failure?.detail).toBe("image trop lourde");
    expect(fills).toEqual([]);
  });

  it("montre le refus du démon sans toucher à l'image, puis l'efface au choix suivant", async () => {
    mocks.pickAvatarFile.mockResolvedValue(file);
    mocks.runCommand.mockResolvedValueOnce(refused("image trop lourde"));
    const { work, fills } = workFor();

    await work.choose();
    expect(work.busy).toBe(false);
    expect(work.failure).toEqual({ code: "command_refused", detail: "image trop lourde" });
    expect(fills).toEqual([]);

    await work.choose();
    expect(work.failure).toBeNull();
    expect(fills).toEqual(["rin: stored.png"]);
  });

  it.each([
    [{ code: "not_unicode", detail: "d\ufffde.png" }, "not_unicode", "d\ufffde.png"],
    [{ code: "picker_gone", detail: "closed" }, "picker_gone", "closed"],
    ["pas de fenêtre", "bridge_rejected", "pas de fenêtre"],
  ])("dit pourquoi le sélecteur a échoué : %j", async (error, code, detail) => {
    mocks.pickAvatarFile.mockRejectedValue(error);
    const { work } = workFor();

    await work.choose();

    expect(work.busy).toBe(false);
    expect(work.failure).toEqual({ code, detail });
    expect(mocks.runCommand).not.toHaveBeenCalled();
  });

  it("reste occupé tant que le sélecteur est ouvert, et sert l'agent du départ", async () => {
    let answer = (_file: string) => {};
    mocks.pickAvatarFile.mockReturnValue(
      new Promise((resolve) => {
        answer = resolve;
      }),
    );
    const { work, fills, shown } = workFor();

    const choosing = work.choose();
    expect(work.busy).toBe(true);
    await work.choose();
    await work.store("/images/autre.png");
    expect(mocks.pickAvatarFile).toHaveBeenCalledTimes(1);
    expect(mocks.runCommand).not.toHaveBeenCalled();

    shown.name = "bob";
    answer(file);
    await choosing;

    expect(work.busy).toBe(false);
    expect(mocks.runCommand.mock.calls[0]?.[0]).toContain("--name=rin");
    expect(fills).toEqual(["rin: stored.png"]);
  });
});
