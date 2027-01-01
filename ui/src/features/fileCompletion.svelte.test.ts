import { beforeEach, describe, expect, it, vi } from "vitest";
import type { CommandOutcome } from "../daemon";
import type { ProjectRow } from "../model/projects";
import type { Session } from "../model/sessions";
import { ComposerCompletions } from "./composerCompletions.svelte";
import { FileCompletion } from "./fileCompletion.svelte";
import { MentionCompletion } from "./mentionCompletion.svelte";

const daemon = vi.hoisted(() => ({ runCommand: vi.fn() }));

vi.mock("./mentionGlyph", () => ({ mentionGlyph: () => ({ glyph: () => null, tone: "sage" }) }));

vi.mock("../daemon", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../daemon")>()),
  ...daemon,
}));

const session = { name: "main", project: "herrscher" } as Session;
const projects = [{ name: "herrscher", repos: ["herrscher"] }] as ProjectRow[];

function answer(files: string[], truncated = false): CommandOutcome {
  return {
    ok: true,
    reply: {
      kind: "done",
      text: JSON.stringify({ files, truncated }),
      notice: null,
      output: null,
    },
  };
}

function deferred<T>() {
  let resolve: (value: T) => void = () => {};
  const promise = new Promise<T>((done) => {
    resolve = done;
  });
  return { promise, resolve };
}

function keyboard(key: string): KeyboardEvent {
  return { key, altKey: false, ctrlKey: false, metaKey: false, shiftKey: false } as KeyboardEvent;
}

function fixture(initial: string) {
  const source = {
    text: initial,
    session,
    projects,
    write(text: string, caret: number) {
      this.text = text;
      this.caret = caret;
    },
    caret: initial.length,
  };
  const mentions = new MentionCompletion("m", "fr", source);
  const files = new FileCompletion("f", "fr", source, instantClock);
  const completions = new ComposerCompletions(mentions, files);
  const type = (text: string, caret = text.length) => {
    source.text = text;
    completions.written(caret);
  };
  return { source, mentions, files, completions, type };
}

const instantClock = { wait: () => Promise.resolve() };

const settle = () => new Promise((done) => setTimeout(done, 0));

beforeEach(() => {
  daemon.runCommand.mockReset();
});

describe("the file menu", () => {
  it("asks the daemon once, for the last query typed, with the row limit", async () => {
    daemon.runCommand.mockResolvedValue(answer(["src/app.ts"]));
    const { type, files } = fixture("");

    type("@s");
    type("@sr");
    type("@src");
    await settle();

    expect(daemon.runCommand).toHaveBeenCalledTimes(1);
    expect(daemon.runCommand).toHaveBeenCalledWith(
      expect.arrayContaining(["session", "files", "--name=main", "--query=src", "--limit=8"]),
      "fr",
    );
    expect(files.choices).toEqual(["src/app.ts"]);
  });

  it("drops an answer that arrives after a newer keystroke", async () => {
    const slow = deferred<CommandOutcome>();
    daemon.runCommand
      .mockReturnValueOnce(slow.promise)
      .mockResolvedValueOnce(answer(["abfresh.ts"]));
    const { type, files } = fixture("");

    type("@a");
    await settle();
    type("@ab");
    await settle();
    slow.resolve(answer(["abstale.ts"]));
    await settle();

    expect(files.choices).toEqual(["abfresh.ts"]);
  });

  it("never offers a row of the previous query, and Enter waits for the answer", async () => {
    const slow = deferred<CommandOutcome>();
    daemon.runCommand
      .mockResolvedValueOnce(answer(["README.md", "src/app.ts"]))
      .mockReturnValueOnce(slow.promise);
    const { type, files, completions, source } = fixture("");
    type("@");
    await settle();

    type("@schema");
    await settle();
    expect(files.choices).toEqual([]);
    expect(completions.keydown(keyboard("Enter"))).toBe(true);
    expect(source.text).toBe("@schema");

    slow.resolve(answer([]));
    await settle();
    expect(completions.keydown(keyboard("Enter"))).toBe(false);
  });

  it("forgets the rows once a path is chosen", async () => {
    daemon.runCommand.mockResolvedValue(answer(["src/app.ts"]));
    const { type, files } = fixture("");
    type("@src");
    await settle();

    files.choose("src/app.ts");
    type("@src/app.ts @");

    expect(files.choices).toEqual([]);
  });

  it("forgets the rows of the session it left", async () => {
    daemon.runCommand.mockResolvedValue(answer(["src/app.ts"]));
    const { type, files, completions } = fixture("");
    type("@src");
    await settle();

    completions.leave();

    expect(files.open).toBe(false);
    expect(files.listing.read.files).toEqual([]);
    expect(files.listing.read.answered).toBe(false);
  });

  it("keeps the daemon's refusal and shows no row", async () => {
    daemon.runCommand.mockResolvedValue({
      ok: true,
      reply: { kind: "refused", reason: "pas de dépôt git" },
    });
    const { type, files } = fixture("");
    type("@src");
    await settle();

    expect(files.choices).toEqual([]);
    expect(files.listing.read.failure).toEqual({
      code: "command_refused",
      detail: "pas de dépôt git",
    });
  });

  it("inserts the chosen path with one blank after it and replaces the whole token", async () => {
    daemon.runCommand.mockResolvedValue(answer(["core/contracts/schema.go"]));
    const { type, files, source } = fixture("voir @co bien");
    type("voir @co bien", 8);
    await settle();

    files.choose("core/contracts/schema.go");

    expect(source.text).toBe("voir @core/contracts/schema.go bien");
    expect(source.caret).toBe(31);
  });

  it("opens only the menu of the token under the caret", async () => {
    daemon.runCommand.mockResolvedValue(answer(["src/app.ts"]));
    const { type, mentions, files, completions } = fixture("");

    type("@src");
    await settle();
    expect(completions.current).toBe(files);

    type("voir #1", 7);
    expect(mentions.open).toBe(true);
    expect(files.open).toBe(false);
    expect(completions.current).toBe(mentions);
  });

  it("stays closed after Escape until a new @ starts", async () => {
    daemon.runCommand.mockResolvedValue(answer(["src/app.ts"]));
    const { type, files, completions } = fixture("");
    type("@src");
    await settle();

    expect(completions.keydown(keyboard("Escape"))).toBe(true);
    type("@src/a");
    expect(files.open).toBe(false);

    type("@src/a ");
    type("x @b");
    expect(files.open).toBe(true);
  });
});
