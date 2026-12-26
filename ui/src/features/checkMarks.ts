import {
  Circle,
  CircleAlert,
  CircleCheck,
  CircleDashed,
  CirclePause,
  type IconGlyph,
  type Tone,
} from "../lib/ui";
import type { CheckMark } from "../model/checkLabel";

export const checkGlyphs: Record<CheckMark, IconGlyph> = {
  passed: CircleCheck,
  running: CircleDashed,
  queued: CirclePause,
  neutral: Circle,
  failed: CircleAlert,
};

export const checkTones: Record<CheckMark, Tone> = {
  passed: "sage",
  running: "info",
  queued: "di",
  neutral: "di",
  failed: "ci-failed",
};
