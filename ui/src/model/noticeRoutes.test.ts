import { beforeEach, describe, expect, it, vi } from "vitest";
import type { CommandOutcome } from "../daemon";
import {
  loadNoticeRouting,
  noticeRouteCall,
  parseNoticeRoutes,
  phoneSurface,
  routeState,
} from "./noticeRoutes";

const daemon = vi.hoisted(() => ({ runCommand: vi.fn() }));

vi.mock("../daemon", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../daemon")>()),
  ...daemon,
}));

const answer = JSON.stringify({ routes: { approval: ["phone", "discord"], turn: [] } });

function done(text: string): CommandOutcome {
  return { ok: true, reply: { kind: "done", text, notice: null, output: null } };
}

function daemonAnnouncing(...paths: string[]) {
  const commands = paths.map((path) => ({ path: path.split(" "), help: "", params: [] }));
  daemon.runCommand.mockImplementation(async (argv: string[]) =>
    argv[0] === "commands" ? done(JSON.stringify(commands)) : done(answer),
  );
}

beforeEach(() => {
  daemon.runCommand.mockReset();
});

describe("where an event goes", () => {
  it("tells apart a surface that is off and one the daemon said nothing about", () => {
    const routes = parseNoticeRoutes(answer) ?? {};
    expect(routeState(routes, "approval", phoneSurface)).toBe(true);
    expect(routeState(routes, "turn", phoneSurface)).toBe(false);
    expect(routeState(routes, "failure", phoneSurface)).toBe("unknown");
  });

  it("refuses an answer without routes", () => {
    expect(parseNoticeRoutes("[]")).toBeNull();
    expect(parseNoticeRoutes("{}")).toBeNull();
  });

  it("names the event, the surface and the value it writes", () => {
    expect(noticeRouteCall("host", "telegram", false).params).toEqual({
      event: "host",
      surface: "telegram",
      value: "off",
    });
  });
});

describe("loadNoticeRouting", () => {
  it("asks for no route a daemon does not announce", async () => {
    daemonAnnouncing("notice list");
    expect(await loadNoticeRouting("fr")).toEqual({
      ok: true,
      value: { routes: {}, writable: false },
    });
    expect(daemon.runCommand).toHaveBeenCalledOnce();
  });

  it("reads the routes and whether they can be written", async () => {
    daemonAnnouncing("notice routes", "notice route");
    expect(await loadNoticeRouting("en")).toEqual({
      ok: true,
      value: { routes: { approval: ["phone", "discord"], turn: [] }, writable: true },
    });
  });
});
