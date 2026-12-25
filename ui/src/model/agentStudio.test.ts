import { describe, expect, it } from "vitest";
import { argvOfCall } from "../verbs/call";
import {
  avatarContentCall,
  bareStudio,
  parseSharedSouls,
  parseStoredAvatar,
  parseTries,
  parseVersions,
  setAvatarLine,
  studioOf,
} from "./agentStudio";
import type { DaemonVerb } from "./commands";

function verb(path: string, operand = false): DaemonVerb {
  const params = [{ name: "name", help: "", required: true, valueRequired: true, operand }];
  return { path: path.split(" "), help: "", params, tool: false };
}

const frame = { zoom: 115, turn: 90, x: 1, y: -2 };

describe("studioOf", () => {
  it("announces only what the daemon lists", () => {
    const studio = studioOf([verb("agent avatar tries"), verb("agent set-visibility")]);
    expect([...studio.announced].sort()).toEqual(["tries", "visibility"]);
  });

  it("takes for a bank a family that can list, search and serve images", () => {
    const studio = studioOf([
      ...["list", "search", "content"].map((operation) => verb(`imagebank ${operation}`)),
      ...["list", "search"].map((operation) => verb(`drive ${operation}`)),
    ]);
    expect(studio.banks).toEqual(["imagebank"]);
  });
});

describe("avatarContentCall", () => {
  it("asks the daemon for the cropped image when it can serve it", () => {
    const studio = studioOf([verb("agent avatar content")]);
    const call = avatarContentCall(studio, "rin.png", frame);
    expect(call && argvOfCall(call)).toEqual([
      "agent",
      "avatar",
      "content",
      "--value=rin.png",
      "--zoom=115",
      "--turn=90",
      "--x=1",
      "--y=-2",
      "--json",
    ]);
  });

  it("asks for the whole image without a frame when nothing is cropped", () => {
    const studio = studioOf([verb("agent avatar content")]);
    const call = avatarContentCall(studio, "rin.png", { zoom: 100, turn: 0, x: 0, y: 0 });
    expect(call && argvOfCall(call)).toEqual([
      "agent",
      "avatar",
      "content",
      "--value=rin.png",
      "--json",
    ]);
  });

  it("falls back on the bank that holds the image", () => {
    const call = avatarContentCall(bareStudio, "imagebank:studio:c0ffee", null);
    expect(call && argvOfCall(call)).toEqual([
      "imagebank",
      "content",
      "--bank=studio",
      "--hash=c0ffee",
      "--json",
    ]);
  });

  it("asks nothing for a file no command can read", () => {
    expect(avatarContentCall(bareStudio, "rin.png", null)).toBeNull();
  });
});

describe("setAvatarLine", () => {
  it("writes the form the daemon accepts", () => {
    expect(setAvatarLine(studioOf([verb("agent set-avatar", true)]), "rin", "rin.png")).toBe(
      "herrscher agent set-avatar rin rin.png",
    );
    expect(setAvatarLine(studioOf([verb("agent set-avatar")]), "rin", "rin.png")).toBe(
      "herrscher agent set-avatar --name=rin --value=rin.png",
    );
  });
});

describe("the replies of the studio", () => {
  it("reads a round of tries", () => {
    const round = {
      prompt: "renarde",
      agent: "pixel",
      generator: "pixellab",
      cost: 0.02,
      tries: ["a.png", "b.png"],
    };
    expect(parseTries(JSON.stringify(round))).toEqual(round);
    expect(parseTries("[]")).toBeNull();
  });

  it("refuses the whole list when a version has no value", () => {
    const kept = { value: "a.png", createdAt: "2026-11-04T12:00:00Z" };
    expect(parseVersions(JSON.stringify([kept]))).toEqual([kept]);
    expect(parseVersions(JSON.stringify([kept, { createdAt: "x" }]))).toBeNull();
  });

  it("keeps apart a soul every agent reads and one that nobody reads", () => {
    expect(parseSharedSouls('[{"name":"USER.md"},{"name":"TEAM.md","agents":0}]')).toEqual([
      { name: "USER.md", agents: null },
      { name: "TEAM.md", agents: 0 },
    ]);
  });

  it("has no stored avatar without a value", () => {
    expect(parseStoredAvatar('{"value":"rin.png"}')).toBe("rin.png");
    expect(parseStoredAvatar("{}")).toBeNull();
  });
});
