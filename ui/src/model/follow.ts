export const terminalCommand = "herrscher";

export type FollowSurface =
  | { kind: "here" }
  | { kind: "gateway"; name: string }
  | { kind: "terminal"; command: string };

export interface FollowButton {
  gateways: string[];
  surfaces: FollowSurface[];
}

export function followButton(
  configured: readonly string[],
  followed: readonly string[],
): FollowButton {
  return {
    gateways: uniqueNames(followed),
    surfaces: followSurfaces([...configured, ...followed]),
  };
}

export function followSurfaces(gateways: readonly string[]): FollowSurface[] {
  return [
    { kind: "here" },
    ...uniqueNames(gateways).map((name): FollowSurface => ({ kind: "gateway", name })),
    { kind: "terminal", command: terminalCommand },
  ];
}

function uniqueNames(names: readonly string[]): string[] {
  return [...new Set(names.filter((name) => name !== ""))];
}

export function surfaceKey(surface: FollowSurface): string {
  return surface.kind === "gateway" ? `gateway:${surface.name}` : surface.kind;
}

export function gatewayTitle(name: string): string {
  return name.charAt(0).toLocaleUpperCase() + name.slice(1);
}
