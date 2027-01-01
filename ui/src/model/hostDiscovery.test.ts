import { describe, expect, it } from "vitest";
import { parseHostDiscovery } from "./hostDiscovery";

const nas = { name: "nas", address: "192.168.1.20", route: "lan", fingerprint: "SHA256:abc" };

describe("parseHostDiscovery", () => {
  it("calls a machine verified only when its daemon proved it", () => {
    const text = JSON.stringify({ candidates: [nas, { ...nas, daemon_chain: true }] });
    expect(parseHostDiscovery(text)?.candidates.map(({ verified }) => verified)).toEqual([
      false,
      true,
    ]);
  });

  it("names the sources that could not be read", () => {
    const text = '{"candidates":null,"unavailable":[{"source":"ssh","reason":"timeout"}]}';
    expect(parseHostDiscovery(text)).toEqual({ candidates: [], unreadSources: ["ssh"] });
  });

  it("refuses a route it does not know", () => {
    expect(
      parseHostDiscovery(JSON.stringify({ candidates: [{ ...nas, route: "pigeon" }] })),
    ).toBeNull();
  });
});
