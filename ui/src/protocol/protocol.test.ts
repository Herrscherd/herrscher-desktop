import { describe, expect, it } from "vitest";
import schema from "../../../schema/protocol.schema.json";
import {
  ApprovalAnsweredTextValues,
  CompactTriggerValues,
  EventTypeValues,
  GapValueValues,
  NoticeParams,
  PROTOCOL_VERSION,
  ToolCallStateValues,
} from "./constants";
import { badFieldsOf, shapeErrorsOf } from "./guard";
import { validateEventFrame, validateMenuPayload } from "./validators";

const envelope = { protocol: 2, session: "s1", seq: 1 };

describe("protocol constants", () => {
  it("follow the schema they were generated from", () => {
    expect(PROTOCOL_VERSION).toBe(schema["x-protocol-version"]);
    expect([...EventTypeValues]).toEqual(schema.$defs.EventFrame.properties.t.enum);
    expect([...ToolCallStateValues]).toEqual(schema.$defs.ToolCallState.enum);
    expect([...CompactTriggerValues]).toEqual(schema.$defs.CompactTrigger.enum);
  });

  it("carry the parameters of every notice code", () => {
    for (const notice of schema.$defs.Notice.properties.code["x-notice-codes"]) {
      expect(NoticeParams[notice.code]).toEqual(notice.params);
    }
  });

  it("carry the values written inline in the event branches", () => {
    const branches = schema.$defs.EventFrame.allOf;
    const gap = branches.find((branch) => branch.if.properties.t.enum[0] === "gap");
    expect([...GapValueValues]).toEqual(gap?.then.properties.value.enum);
    const answered = branches.find(
      (branch) => branch.if.properties.t.enum[0] === "approval_answered",
    );
    expect([...ApprovalAnsweredTextValues]).toEqual(answered?.then.properties.text?.enum);
  });
});

describe("generated validators", () => {
  it("accept a frame carrying a field the schema does not know", () => {
    const frame = { ...envelope, t: "chunk", text: "hi", added_by_newer_daemon: true };
    expect(validateEventFrame(frame)).toBe(true);
  });

  it("refuse a known field of the wrong type and name it", () => {
    const frame = { ...envelope, t: "chunk", text: 5 };
    expect(validateEventFrame(frame)).toBe(false);
    expect(badFieldsOf(validateEventFrame)).toEqual(["text"]);
  });

  it("ignore enum violations, which the projection turns into defaults", () => {
    const frame = { ...envelope, t: "gap", value: "unknown_value" };
    expect(validateEventFrame(frame)).toBe(false);
    expect(badFieldsOf(validateEventFrame)).toEqual([]);
    expect(shapeErrorsOf(validateEventFrame)).toEqual([]);
  });

  it("validates the payload embedded in a JSON string", () => {
    expect(validateMenuPayload({ prompt: "p", options: [{ label: "a", value: "b" }] })).toBe(true);
    expect(validateMenuPayload({ prompt: 3, options: [] })).toBe(false);
    expect(badFieldsOf(validateMenuPayload)).toEqual(["prompt"]);
  });
});
