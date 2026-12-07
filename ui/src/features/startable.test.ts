import { describe, expect, it } from "vitest";
import { canStartDaemon } from "./startable";

describe("canStartDaemon", () => {
  it("offers to start the daemon when it is unreachable or its service did not start", () => {
    expect(canStartDaemon("daemon_unreachable")).toBe(true);
    expect(canStartDaemon("service_refused")).toBe(true);
    expect(canStartDaemon("service_silent")).toBe(true);
  });

  it("never offers to start a daemon that received a command it could not run", () => {
    expect(canStartDaemon("command_refused")).toBe(false);
  });
});
