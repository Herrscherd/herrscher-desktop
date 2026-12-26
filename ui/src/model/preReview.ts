import type { MessageKey, Translate } from "../i18n";
import { axisOf, type ReviewAxis } from "./agentReview";
import { isRow, optionalCount, type Row, text } from "./wire";

export type LocalCheckState = "passed" | "failed" | "running";

export interface AxisReview {
  axis: ReviewAxis;
  blocking: number;
}

export interface LocalCheck {
  command: string;
  state: LocalCheckState;
}

export interface PreReview {
  axes: AxisReview[];
  check: LocalCheck | null;
}

export interface LineNote {
  path: string;
  line: number | null;
  agent: string;
  body: string;
  createdAt: string;
}

const localCheckStates: readonly LocalCheckState[] = ["passed", "failed", "running"];

function axisReviewOf(value: unknown): AxisReview | null {
  if (!isRow(value)) {
    return null;
  }
  const axis = axisOf(value.axis);
  const blocking = optionalCount(value, "blocking");
  return axis === null || blocking === null ? null : { axis, blocking };
}

function localCheckOf(value: unknown): LocalCheck | null {
  if (!isRow(value)) {
    return null;
  }
  const command = text(value, "command");
  const state = localCheckStates.find((known) => known === value.state);
  return command === "" || state === undefined ? null : { command, state };
}

export function preReviewOf(value: unknown): PreReview | null {
  if (!isRow(value)) {
    return null;
  }
  const axes = Array.isArray(value.axes)
    ? value.axes.flatMap((row) => axisReviewOf(row) ?? [])
    : [];
  const check = localCheckOf(value.check);
  return axes.length === 0 && check === null ? null : { axes, check };
}

export function lineOf(row: Row): number | null {
  const { line } = row;
  return typeof line === "number" && Number.isInteger(line) && line > 0 ? line : null;
}

export function lineNotesOf(value: unknown): LineNote[] {
  if (!Array.isArray(value)) {
    return [];
  }
  return value.flatMap((row) => {
    if (!isRow(row)) {
      return [];
    }
    const note = {
      path: text(row, "path"),
      line: lineOf(row),
      agent: text(row, "agent"),
      body: text(row, "body"),
      createdAt: text(row, "createdAt"),
    };
    return note.path === "" || note.agent === "" || note.body === "" ? [] : [note];
  });
}

export function blockingCount(axes: readonly AxisReview[]): number {
  return axes.reduce((total, { blocking }) => total + blocking, 0);
}

function countKey(count: number, none: MessageKey, one: MessageKey, many: MessageKey): MessageKey {
  if (count === 0) {
    return none;
  }
  return count === 1 ? one : many;
}

export function axesText(axes: readonly AxisReview[], t: Translate): string {
  const blocking = blockingCount(axes);
  const read = axes.length === 1 ? "review.gate.axisOne" : "review.gate.axisCount";
  const verdict = countKey(
    blocking,
    "review.gate.blockingNone",
    "review.gate.blockingOne",
    "review.gate.blockingCount",
  );
  return `${t(read, { count: axes.length })}, ${t(verdict, { count: blocking })}`;
}
