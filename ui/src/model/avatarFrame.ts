import { isRow, type Row } from "./wire";

export interface AvatarFrame {
  zoom: number;
  turn: number;
  x: number;
  y: number;
}

export interface FrameCircle {
  left: number;
  top: number;
  side: number;
}

export const wholeFrame: AvatarFrame = { zoom: 100, turn: 0, x: 0, y: 0 };
export const frameZoom = { min: 100, max: 150, step: 5 } as const;

const quarterTurn = 90;
const fullTurn = 360;

function finite(row: Row, key: string): number | null {
  const value = row[key];
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

function within(value: number, low: number, high: number): number {
  return Math.min(high, Math.max(low, value));
}

function reach(zoom: number): number {
  return (100 - 10_000 / zoom) / 2;
}

function kept(frame: AvatarFrame): AvatarFrame {
  const zoom = within(frame.zoom, frameZoom.min, frameZoom.max);
  const limit = reach(zoom);
  return {
    zoom,
    turn: ((frame.turn % fullTurn) + fullTurn) % fullTurn,
    x: within(frame.x, -limit, limit) + 0,
    y: within(frame.y, -limit, limit) + 0,
  };
}

export function parseFrame(row: Row, key: string): AvatarFrame | null {
  const value = row[key];
  if (!isRow(value)) {
    return null;
  }
  const [zoom, turn, x, y] = [
    finite(value, "zoom"),
    finite(value, "turn"),
    finite(value, "x"),
    finite(value, "y"),
  ];
  return zoom === null || turn === null || x === null || y === null
    ? null
    : kept({ zoom, turn, x, y });
}

export function sameFrame(left: AvatarFrame | null, right: AvatarFrame | null): boolean {
  const [first, second] = [left ?? wholeFrame, right ?? wholeFrame];
  return (
    first.zoom === second.zoom &&
    first.turn === second.turn &&
    first.x === second.x &&
    first.y === second.y
  );
}

export function zoomed(frame: AvatarFrame, zoom: number): AvatarFrame {
  return kept({ ...frame, zoom });
}

export function turned(frame: AvatarFrame): AvatarFrame {
  return kept({ ...frame, turn: frame.turn + quarterTurn });
}

export function centred(frame: AvatarFrame): AvatarFrame {
  return { ...frame, x: 0, y: 0 };
}

export function moved(frame: AvatarFrame, x: number, y: number): AvatarFrame {
  return kept({ ...frame, x: frame.x + x, y: frame.y + y });
}

export function circleIn(frame: AvatarFrame, side: number): FrameCircle {
  const radius = Math.floor((side * 50) / frame.zoom);
  const start = side / 2 - radius;
  return {
    left: start + (frame.x * side) / 100,
    top: start + (frame.y * side) / 100,
    side: radius * 2,
  };
}

export function frameParams(frame: AvatarFrame): Record<string, string> {
  return {
    zoom: String(frame.zoom),
    turn: String(frame.turn),
    x: String(frame.x),
    y: String(frame.y),
  };
}
