import { describe, expect, it } from "vitest";
import { cachedListing, type Listing } from "./listing";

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
