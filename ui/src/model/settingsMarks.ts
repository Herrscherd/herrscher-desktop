import { builtinSurfaces } from "./gateways";
import { type HealthSnapshot, kindsOfGroup } from "./health";
import { vendorHealthGroup } from "./vendors";

export type SettingsMark = { kind: "count"; count: number } | { kind: "alert" };

export function settingsMark(
  section: string,
  snapshot: HealthSnapshot | null,
): SettingsMark | null {
  if (snapshot === null) {
    return null;
  }
  if (section === "passerelles") {
    return {
      kind: "count",
      count: kindsOfGroup(snapshot, "gateways").length + builtinSurfaces.length,
    };
  }
  if (section === "providers") {
    const needsCare = snapshot.checks.some(
      (check) =>
        check.group === vendorHealthGroup && (check.state === "degraded" || check.state === "down"),
    );
    return needsCare ? { kind: "alert" } : null;
  }
  return null;
}
