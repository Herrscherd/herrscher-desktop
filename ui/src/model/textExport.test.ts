import { beforeEach, describe, expect, it, vi } from "vitest";
import { datedFileName, exportText } from "./textExport";

const bridge = vi.hoisted(() => ({ saveTextFile: vi.fn(), fixtureRequested: vi.fn() }));

vi.mock("../bridge/commands", () => ({ commands: { saveTextFile: bridge.saveTextFile } }));
vi.mock("../fixture/gate", () => ({ fixtureRequested: bridge.fixtureRequested }));

function exported() {
  return exportText("Exporter", "memoire.json", "{}\n");
}

beforeEach(() => {
  bridge.saveTextFile.mockReset();
  bridge.fixtureRequested.mockReturnValue(false);
});

describe("exportText", () => {
  it("gives the path really written", async () => {
    bridge.saveTextFile.mockResolvedValue("/docs/memoire.json");
    expect(await exported()).toEqual({ kind: "written", path: "/docs/memoire.json" });
    expect(bridge.saveTextFile).toHaveBeenCalledWith("Exporter", "memoire.json", "{}\n");
  });

  it("claims nothing when the person closes the file picker", async () => {
    bridge.saveTextFile.mockResolvedValue(null);
    expect(await exported()).toEqual({ kind: "cancelled" });
  });

  it("gives the reason the file was not written", async () => {
    bridge.saveTextFile.mockRejectedValue({ code: "not_written", detail: "disque plein" });
    expect(await exported()).toEqual({
      kind: "failed",
      failure: { code: "not_written", detail: "disque plein" },
    });
  });

  it("writes nothing in the demonstration", async () => {
    bridge.fixtureRequested.mockReturnValue(true);
    expect(await exported()).toEqual({ kind: "demonstration" });
    expect(bridge.saveTextFile).not.toHaveBeenCalled();
  });
});

describe("datedFileName", () => {
  it("dates the file with the local day", () => {
    expect(datedFileName("memoire", new Date(2026, 0, 5, 23, 30).getTime())).toBe(
      "memoire-2026-01-05.json",
    );
  });
});
