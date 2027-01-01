import { describe, expect, it } from "vitest";
import { argvOfCall } from "../verbs/call";
import {
  editorLead,
  editorSetCall,
  parseEditorSettings,
  parseEditors,
  shortcutKeys,
} from "./editors";

const base = {
  name: "VS Code",
  state: "installed",
  default: false,
  extension: null,
  capabilities: [],
  detectedin: null,
  products: [],
  protocol: null,
  snippet: null,
};

function editorOf(overrides: Record<string, unknown>) {
  const [editor] = parseEditors(JSON.stringify([{ ...base, id: "vscode", ...overrides }])) ?? [];
  if (editor === undefined) {
    throw new Error("la ligne de test doit être un éditeur valide");
  }
  return editor;
}

describe("parseEditors", () => {
  it("refuses the whole list when one row has a state it does not know", () => {
    const json = JSON.stringify([
      { ...base, id: "vscode" },
      { ...base, id: "weird", state: "launching" },
    ]);
    expect(parseEditors(json)).toBeNull();
  });

  it("refuses the whole list when one row has no id", () => {
    expect(
      parseEditors(
        JSON.stringify([
          { ...base, id: "vscode" },
          { ...base, id: "" },
        ]),
      ),
    ).toBeNull();
  });

  it("keeps every row of a valid list in order", () => {
    const json = JSON.stringify([
      { ...base, id: "vscode" },
      { ...base, id: "zed", state: "connected", protocol: "acp" },
    ]);
    expect(parseEditors(json)?.map((editor) => editor.id)).toEqual(["vscode", "zed"]);
  });

  it("returns null when the payload is not a list", () => {
    expect(parseEditors(JSON.stringify({ id: "vscode" }))).toBeNull();
  });

  it("reads an extension only when it has a name", () => {
    const json = JSON.stringify([
      { ...base, id: "a", extension: { name: "herrscher", version: "0.4.2" } },
      { ...base, id: "b", extension: { name: "", version: "1" } },
    ]);
    const [withExtension, withoutExtension] = parseEditors(json) ?? [];
    expect(withExtension?.extension).toEqual({ name: "herrscher", version: "0.4.2" });
    expect(withoutExtension?.extension).toBeNull();
  });
});

describe("parseEditorSettings", () => {
  const settings = {
    openwith: "vscode",
    worktreewindow: true,
    selection: "Ctrl+Maj+H",
    inlinediffs: true,
    approvals: false,
    mcpserver: false,
  };

  it("reads every field when the booleans are present", () => {
    expect(parseEditorSettings(JSON.stringify(settings))).toEqual({
      openWith: "vscode",
      worktreeWindow: true,
      selection: "Ctrl+Maj+H",
      inlineDiffs: true,
      approvals: false,
      mcpServer: false,
    });
  });

  it("refuses the payload when a boolean is missing instead of inventing false", () => {
    const partial: Record<string, unknown> = { ...settings };
    delete partial.mcpserver;
    expect(parseEditorSettings(JSON.stringify(partial))).toBeNull();
  });
});

describe("editorSetCall", () => {
  it("writes one field per call", () => {
    expect(argvOfCall(editorSetCall({ field: "inlineDiffs", value: false }))).toEqual([
      "editor",
      "set",
      "--inline-diffs=false",
    ]);
  });

  it("writes the open-with editor by id", () => {
    expect(argvOfCall(editorSetCall({ field: "openWith", value: "zed" }))).toEqual([
      "editor",
      "set",
      "--open-with=zed",
    ]);
  });
});

describe("editorLead", () => {
  it("prefers the protocol of a connected editor", () => {
    expect(editorLead(editorOf({ state: "connected", protocol: "ACP" }))).toEqual({
      key: "editors.row.protocol",
      protocol: "ACP",
    });
  });

  it("says which products a missing editor could come from", () => {
    expect(editorLead(editorOf({ state: "missing", products: ["GoLand", "RustRover"] }))).toEqual({
      key: "editors.row.missing",
      products: ["GoLand", "RustRover"],
    });
  });

  it("shows the snippet of a manual editor", () => {
    expect(editorLead(editorOf({ state: "manual", snippet: "herrscher.nvim" }))).toEqual({
      key: "editors.row.snippet",
      snippet: "herrscher.nvim",
    });
  });

  it("falls back to the detected path before the extension", () => {
    expect(
      editorLead(
        editorOf({
          detectedin: "~/.cursor",
          extension: { name: "herrscher", version: "1" },
        }),
      ),
    ).toEqual({ key: "editors.row.detected", path: "~/.cursor" });
  });

  it("says nothing when the daemon gave no lead fact", () => {
    expect(editorLead(editorOf({}))).toBeNull();
  });
});

describe("shortcutKeys", () => {
  it("splits a shortcut into its keys without empty parts", () => {
    expect(shortcutKeys("Ctrl+Maj+H")).toEqual(["Ctrl", "Maj", "H"]);
    expect(shortcutKeys("")).toEqual([]);
  });
});
