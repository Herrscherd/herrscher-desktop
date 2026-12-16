import { describe, expect, it } from "vitest";
import { translator } from "../i18n";
import en from "../i18n/en.json";
import fr from "../i18n/fr.json";
import { defaultAccountOf, healthGroups, parseHealth } from "./health";
import {
  isVendorId,
  type VendorId,
  vendorDeclarations,
  vendorHealthGroup,
  vendorIdentityLabel,
  vendorLabel,
} from "./vendors";

const vendorIds = Object.keys(vendorDeclarations) as VendorId[];
const translate = translator("fr");

function check(group: string, name: string, account: string, isDefault: boolean): string {
  return `{"group":"${group}","name":"${name}","account":"${account}","default":${isDefault},"state":"ok"}`;
}

function snapshotOf(checks: string[]) {
  return parseHealth(`{"pid":1,"version":"v","socket":"/s","checks":[${checks.join(",")}]}`);
}

describe("vendor registry", () => {
  it("gives every vendor a label in both catalogs", () => {
    for (const vendor of vendorIds) {
      const key = vendorDeclarations[vendor].label;
      expect(en).toHaveProperty([key]);
      expect(fr).toHaveProperty([key]);
    }
  });

  it("recognises the declared vendors and nothing else", () => {
    for (const vendor of vendorIds) {
      expect(isVendorId(vendor)).toBe(true);
    }
    for (const name of ["grok", "", "toString", "constructor", "__proto__"]) {
      expect(isVendorId(name)).toBe(false);
    }
  });

  it("translates a declared vendor and keeps the name of an unknown one", () => {
    expect(vendorLabel("claude", translate)).toBe("Claude");
    expect(vendorLabel("codex", translator("en"))).toBe("Codex");
    expect(vendorLabel("grok", translate)).toBe("grok");
    expect(vendorLabel("toString", translate)).toBe("toString");
  });

  it("prefers the daemon display name and falls back on the registry label", () => {
    expect(vendorIdentityLabel({ name: "claude", displayName: "Claude Max" }, translate)).toBe(
      "Claude Max",
    );
    expect(vendorIdentityLabel({ name: "claude", displayName: "" }, translate)).toBe("Claude");
    expect(vendorIdentityLabel({ name: "grok", displayName: "" }, translate)).toBe("grok");
  });

  it("names the health group that lists vendor backends", () => {
    expect(healthGroups).toContain(vendorHealthGroup);
  });
});

describe("vendor default account", () => {
  it("reads the default account from the vendor health group", () => {
    const snapshot = snapshotOf([check(vendorHealthGroup, "claude", "work", true)]);
    expect(defaultAccountOf(snapshot, "claude")).toBe("work");
  });

  it("ignores a default entry of another health group with the same name", () => {
    const snapshot = snapshotOf([check("gateways", "claude", "work", true)]);
    expect(defaultAccountOf(snapshot, "claude")).toBe("");
  });
});
