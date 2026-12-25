import { isRow, type Row, text } from "./wire";

const agentReviewStates = ["running", "approved", "changes", "failed"] as const;

export type AgentReviewState = (typeof agentReviewStates)[number];

export const reviewAxes = [
  "ci",
  "architecture",
  "performance",
  "quality",
  "security",
  "bugs",
  "comments",
  "docs",
] as const;

export type ReviewAxis = (typeof reviewAxes)[number];

export interface AxisReading {
  axis: ReviewAxis;
  remarks: number;
}

export type AgentReviewStanding = AgentReviewState | "stale";

export interface AgentReview {
  agent: string;
  commit: string;
  state: AgentReviewState;
  at: string;
  stale: boolean;
  remarks: number | null;
  axes: AxisReading[];
}

export function wholeCount(row: Row, key: string): number | null {
  const value = row[key];
  return typeof value === "number" && Number.isInteger(value) && value >= 0 ? value : null;
}

export function axisOf(value: unknown): ReviewAxis | null {
  return reviewAxes.find((axis) => axis === value) ?? null;
}

function axisReadings(value: unknown): AxisReading[] {
  if (!Array.isArray(value)) {
    return [];
  }
  return value.flatMap((row) => {
    const axis = isRow(row) ? axisOf(row.axis) : null;
    const remarks = isRow(row) ? wholeCount(row, "remarks") : null;
    return axis === null || remarks === null ? [] : [{ axis, remarks }];
  });
}

export function agentReviewOf(value: unknown): AgentReview | null {
  if (!isRow(value)) {
    return null;
  }
  const state = agentReviewStates.find((candidate) => candidate === value.state);
  const agent = text(value, "agent");
  if (state === undefined || agent === "") {
    return null;
  }
  return {
    agent,
    commit: text(value, "commit"),
    state,
    at: text(value, "at"),
    stale: value.stale === true,
    remarks: wholeCount(value, "remarks"),
    axes: axisReadings(value.axes),
  };
}

export function standingOf(review: AgentReview, headSha: string | null): AgentReviewStanding {
  const headKnown = headSha !== null && headSha !== "" && review.commit !== "";
  return review.stale || (headKnown && review.commit !== headSha) ? "stale" : review.state;
}
