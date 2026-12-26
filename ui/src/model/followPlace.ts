import { oneOf } from "./health";
import { instant, isRow, type Row, text } from "./wire";

export const followLevels = ["all", "agreements"] as const;
export type FollowLevel = (typeof followLevels)[number];

export interface FollowPlace {
  gateway: string;
  place: string;
  threadCreatedAt: number | null;
  level: FollowLevel | null;
}

function followPlaceOf(value: unknown): FollowPlace[] {
  if (!isRow(value) || text(value, "gateway") === "") {
    return [];
  }
  return [
    {
      gateway: text(value, "gateway"),
      place: text(value, "place"),
      threadCreatedAt: instant(value, "threadCreatedAt"),
      level: oneOf(text(value, "level"), followLevels),
    },
  ];
}

export function followPlacesOf(row: Row): FollowPlace[] {
  return Array.isArray(row.follows) ? row.follows.flatMap(followPlaceOf) : [];
}
