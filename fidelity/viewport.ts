export interface Viewport {
  width: number;
  height: number;
}

const viewportKeys = ["width", "height"];

function isPositiveInteger(value: unknown): value is number {
  return typeof value === "number" && Number.isInteger(value) && value > 0;
}

export function parseViewport(value: unknown, owner: string): Viewport {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    throw new Error(`${owner} : viewport doit être un objet { width, height }`);
  }
  const unknownKeys = Object.keys(value).filter((key) => !viewportKeys.includes(key));
  if (unknownKeys.length > 0) {
    throw new Error(`${owner} : clé inconnue dans viewport : ${unknownKeys.join(", ")}`);
  }
  const { width, height } = value as Record<string, unknown>;
  if (!isPositiveInteger(width) || !isPositiveInteger(height)) {
    throw new Error(`${owner} : width et height doivent être des entiers strictement positifs`);
  }
  return { width, height };
}

export function viewportOf(screen: { viewport?: Viewport }, fallback: Viewport): Viewport {
  return screen.viewport ?? fallback;
}
