import type { FullPolicy, HostRow } from "./hosts";

export interface PolicyDrafts {
  policy: FullPolicy;
  cap: string;
  projects: string;
}

export function draftsFor(host: HostRow | null): PolicyDrafts {
  return {
    policy: host?.whenFull ?? "refuse",
    cap: String(host?.maxSessions ?? 0),
    projects: host?.projects.join(", ") ?? "",
  };
}

export function mustReseed(seededHost: string | null, host: HostRow | null): boolean {
  return (host?.name ?? null) !== seededHost;
}
