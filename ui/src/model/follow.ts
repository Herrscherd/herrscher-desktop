export const terminalCommand = "herrscher";

export type FollowSurface =
  | { kind: "here" }
  | { kind: "gateway"; name: string }
  | { kind: "terminal"; command: string };

export function followSurfaces(gateways: readonly string[]): FollowSurface[] {
  const names = [...new Set(gateways.filter((name) => name !== ""))];
  return [
    { kind: "here" },
    ...names.map((name): FollowSurface => ({ kind: "gateway", name })),
    { kind: "terminal", command: terminalCommand },
  ];
}

export function surfaceKey(surface: FollowSurface): string {
  return surface.kind === "gateway" ? `gateway:${surface.name}` : surface.kind;
}

export function gatewayTitle(name: string): string {
  return name.charAt(0).toLocaleUpperCase() + name.slice(1);
}

export function nextSurfaceIndex(current: number, count: number, key: string): number | null {
  if (count === 0) {
    return null;
  }
  switch (key) {
    case "ArrowDown":
      return current < 0 ? 0 : (current + 1) % count;
    case "ArrowUp":
      return current <= 0 ? count - 1 : current - 1;
    case "Home":
      return 0;
    case "End":
      return count - 1;
    default:
      return null;
  }
}
