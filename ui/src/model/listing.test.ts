import { describe, expect, it } from "vitest";
import { cachedListing, type Listing, listingState, readingOutcome } from "./listing";

const fresh: Listing<string> = { ok: true, items: ["overview"] };
const failed: Listing<string> = {
  ok: false,
  failure: { code: "reply_unreadable", detail: "commands list" },
};

function scripted(...results: Listing<string>[]) {
  const calls: string[] = [];
  const load = async (key: string) => {
    calls.push(key);
    return results.shift() ?? fresh;
  };
  return { calls, load };
}

const parseWord = (text: string) => (text === "" ? null : text);

describe("listingState", () => {
  it("tells an answer still awaited and a failed one apart from an empty list", () => {
    expect([null, failed, { ok: true as const, items: [] }, fresh].map(listingState)).toEqual([
      "loading",
      "unavailable",
      "empty",
      "listed",
    ]);
  });
});

describe("readingOutcome", () => {
  it("reports a command the daemon refused as refused, never as a service that did not start", () => {
    const outcome = readingOutcome(
      { ok: true, reply: { kind: "refused", reason: "unknown usage window", notice: null } },
      parseWord,
      "usage",
    );
    expect(outcome).toEqual({
      ok: false,
      failure: { code: "command_refused", detail: "unknown usage window" },
    });
  });

  it("passes a transport failure through unchanged", () => {
    const failure = { code: "daemon_unreachable" as const, detail: "no socket" };
    expect(readingOutcome({ ok: false, failure }, parseWord, "usage")).toEqual({
      ok: false,
      failure,
    });
  });

  it("returns the parsed value of a done reply", () => {
    const outcome = readingOutcome(
      { ok: true, reply: { kind: "done", text: "3 sessions", notice: null, output: null } },
      parseWord,
      "usage",
    );
    expect(outcome).toEqual({ ok: true, value: "3 sessions" });
  });

  it("names the source when a done reply cannot be parsed", () => {
    const outcome = readingOutcome(
      { ok: true, reply: { kind: "done", text: "", notice: null, output: null } },
      parseWord,
      "usage",
    );
    expect(outcome).toEqual({
      ok: false,
      failure: { code: "reply_unreadable", detail: "usage" },
    });
  });
});

describe("cachedListing", () => {
  it("fetches once for a successful listing and serves it from memory after", async () => {
    const source = scripted(fresh);
    const cached = cachedListing(source.load);
    expect(await cached("en")).toEqual(fresh);
    expect(await cached("en")).toEqual(fresh);
    expect(source.calls).toEqual(["en"]);
  });

  it("fetches again after a failure", async () => {
    const source = scripted(failed, fresh);
    const cached = cachedListing(source.load);
    expect(await cached("en")).toEqual(failed);
    expect(await cached("en")).toEqual(fresh);
    expect(source.calls).toEqual(["en", "en"]);
  });

  it("keeps one entry per key", async () => {
    const source = scripted(fresh, fresh);
    const cached = cachedListing(source.load);
    await cached("en");
    await cached("fr");
    expect(source.calls).toEqual(["en", "fr"]);
  });
});
