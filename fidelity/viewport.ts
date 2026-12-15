import type { ScreenGate } from "./diff.ts";

export interface Viewport {
  width: number;
  height: number;
}

export interface Screen extends ScreenGate {
  name: string;
  maquette: string;
  route: string;
  ready: string;
  viewport?: Viewport;
  note?: string;
}

export interface Config {
  viewport: Viewport;
  screens: Screen[];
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

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function loadConfig(text: string): Config {
  const raw: unknown = JSON.parse(text);
  if (!isRecord(raw)) {
    throw new Error("screens.json : la racine doit être un objet");
  }
  const viewport = parseViewport(raw.viewport, "viewport par défaut");
  if (!Array.isArray(raw.screens)) {
    throw new Error("screens.json : screens doit être une liste");
  }
  const screens = raw.screens.map((screen: unknown, index: number) => {
    if (!isRecord(screen)) {
      throw new Error(`screens.json : l'écran à l'indice ${index} doit être un objet`);
    }
    if (screen.viewport === undefined) {
      return screen as Screen;
    }
    return {
      ...screen,
      viewport: parseViewport(screen.viewport, `écran ${String(screen.name)}`),
    } as Screen;
  });
  return { viewport, screens };
}
