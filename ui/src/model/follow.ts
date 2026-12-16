export const terminalCommand = "herrscher";

export type FollowSurface =
  | { kind: "here" }
  | { kind: "gateway"; name: string }
  | { kind: "terminal"; command: string };

export function followedGateways(gateways: readonly string[]): string[] {
  return [...new Set(gateways.filter((name) => name !== ""))];
}

export function followSurfaces(gateways: readonly string[]): FollowSurface[] {
  return [
    { kind: "here" },
    ...followedGateways(gateways).map((name): FollowSurface => ({ kind: "gateway", name })),
    { kind: "terminal", command: terminalCommand },
  ];
}

export function surfaceKey(surface: FollowSurface): string {
  return surface.kind === "gateway" ? `gateway:${surface.name}` : surface.kind;
}

export function gatewayTitle(name: string): string {
  return name.charAt(0).toLocaleUpperCase() + name.slice(1);
}
