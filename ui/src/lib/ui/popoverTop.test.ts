import { describe, expect, it } from "vitest";
import { popoverTop } from "./popoverTop";

const height = 300;
const windowHeight = 900;

describe("popoverTop", () => {
  it("opens under its button while there is room", () => {
    expect(popoverTop({ top: 100, bottom: 126 }, height, windowHeight)).toBe(132);
    expect(popoverTop({ top: 560, bottom: 586 }, height, windowHeight)).toBe(592);
  });

  it("opens over its button when the bottom of the window is too close", () => {
    expect(popoverTop({ top: 561, bottom: 587 }, height, windowHeight)).toBe(255);
    expect(popoverTop({ top: 850, bottom: 876 }, height, windowHeight)).toBe(544);
  });

  it("keeps the asked distance on both sides of its button", () => {
    expect(popoverTop({ top: 100, bottom: 126 }, height, windowHeight, 16)).toBe(142);
    expect(popoverTop({ top: 850, bottom: 876 }, height, windowHeight, 16)).toBe(534);
  });

  it("touches its anchor when no gap is asked", () => {
    expect(popoverTop({ top: 100, bottom: 126 }, height, windowHeight, 0)).toBe(126);
    expect(popoverTop({ top: 850, bottom: 876 }, height, windowHeight, 0)).toBe(550);
  });

  it("stays inside a window too short for either side", () => {
    expect(popoverTop({ top: 200, bottom: 226 }, height, 420)).toBe(112);
    expect(popoverTop({ top: 200, bottom: 226 }, 500, 420)).toBe(8);
  });
});
