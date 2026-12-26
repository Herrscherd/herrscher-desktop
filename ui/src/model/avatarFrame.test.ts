import { describe, expect, it } from "vitest";
import {
  type AvatarFrame,
  centred,
  circleIn,
  moved,
  parseFrame,
  sameFrame,
  turned,
  wholeFrame,
  zoomed,
} from "./avatarFrame";

const cornered: AvatarFrame = { zoom: 125, turn: 90, x: 10, y: -10 };

describe("parseFrame", () => {
  it("reads the frame the daemon keeps", () => {
    expect(
      parseFrame({ avatarFrame: { zoom: 125, turn: 90, x: 5, y: -5 } }, "avatarFrame"),
    ).toEqual({ zoom: 125, turn: 90, x: 5, y: -5 });
  });

  it("brings a frame that leaves the image back inside it", () => {
    expect(
      parseFrame({ avatarFrame: { zoom: 900, turn: -90, x: 80, y: -80 } }, "avatarFrame"),
    ).toEqual({
      zoom: 150,
      turn: 270,
      x: expect.closeTo(16.667, 3),
      y: expect.closeTo(-16.667, 3),
    });
  });

  it("has no frame when a part is missing or is no number", () => {
    expect(parseFrame({}, "avatarFrame")).toBeNull();
    expect(parseFrame({ avatarFrame: { zoom: 125, turn: 0, x: 0 } }, "avatarFrame")).toBeNull();
    expect(
      parseFrame({ avatarFrame: { zoom: "125", turn: 0, x: 0, y: 0 } }, "avatarFrame"),
    ).toBeNull();
  });
});

describe("moving the crop", () => {
  it("stops the circle at the edge of the image", () => {
    expect(moved(cornered, 50, -50)).toEqual(cornered);
    expect(moved(wholeFrame, 5, 5)).toEqual(wholeFrame);
  });

  it("pulls the circle back inside when the zoom goes down", () => {
    expect(zoomed(cornered, 100)).toEqual({ zoom: 100, turn: 90, x: 0, y: 0 });
  });

  it("comes back to the start after four quarter turns", () => {
    expect(turned(cornered).turn).toBe(180);
    expect(turned(turned(turned(turned(cornered))))).toEqual(cornered);
  });

  it("centres without touching the zoom or the turn", () => {
    expect(centred(cornered)).toEqual({ zoom: 125, turn: 90, x: 0, y: 0 });
  });
});

describe("circleIn", () => {
  it("fills the image when nothing is cropped", () => {
    expect(circleIn(wholeFrame, 128)).toEqual({ left: 0, top: 0, side: 128 });
  });

  it("touches the edges the crop is pushed against", () => {
    const { left, top, side } = circleIn(cornered, 200);
    expect({ right: left + side, top, side }).toEqual({ right: 200, top: 0, side: 160 });
  });
});

describe("sameFrame", () => {
  it("counts the absence of a frame as the whole image", () => {
    expect(sameFrame(null, wholeFrame)).toBe(true);
    expect(sameFrame(null, cornered)).toBe(false);
  });

  it.each(["zoom", "turn", "x", "y"] as const)("sees a change of %s", (part) => {
    expect(sameFrame(cornered, { ...cornered, [part]: cornered[part] + 1 })).toBe(false);
  });
});
