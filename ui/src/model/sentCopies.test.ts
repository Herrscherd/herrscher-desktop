import { beforeEach, describe, expect, it, vi } from "vitest";
import type { EventFrame } from "./eventFrame";
import type { HeldMessage } from "./queue";
import { SentCopies } from "./sentCopies";

const staging = vi.hoisted(() => ({ handOverFiles: vi.fn(), discardFiles: vi.fn() }));

vi.mock("../bridge/commands", () => ({ commands: staging }));

const journal = { name: "journal.log", path: "/staged/a/journal.log" };
const capture = { name: "capture.png", path: "/staged/b/capture.png" };

function message(session: string, text: string, attached = [journal]): HeldMessage {
  return { session, text, attached };
}

const read = (session: string, text: string) => ({ t: "human", session, text }) as EventFrame;
const done = (session: string) => ({ t: "reply", session, done: true }) as EventFrame;

let copies: SentCopies;

beforeEach(() => {
  staging.handOverFiles.mockReset().mockResolvedValue(null);
  staging.discardFiles.mockReset().mockResolvedValue(null);
  copies = new SentCopies();
});

describe("copies of the files sent with a message", () => {
  it("outlive the turn that was already running when the message was queued", () => {
    copies.expect(message("api", "read this"));
    copies.hear(done("api"));
    expect(staging.discardFiles).not.toHaveBeenCalled();
    copies.hear(read("api", "read this"));
    copies.hear({ ...done("api"), done: false } as EventFrame);
    expect(staging.discardFiles).not.toHaveBeenCalled();
    copies.hear(done("api"));
    expect(staging.discardFiles.mock.calls).toEqual([[[journal.path]]]);
  });

  it("go when the turn that reads them is abandoned", () => {
    copies.expect(message("api", "read this"));
    copies.hear(read("api", "read this"));
    copies.hear({ t: "abandoned", session: "api" } as EventFrame);
    expect(staging.discardFiles).toHaveBeenCalledWith([journal.path]);
  });

  it("wait for every session the message was sent to", () => {
    copies.expect(message("api", "look"));
    copies.expect(message("web", "look", [journal, capture]));
    copies.hear(read("api", "look"));
    copies.hear(read("web", "look"));
    copies.hear(done("api"));
    expect(staging.discardFiles).not.toHaveBeenCalled();
    copies.hear(done("web"));
    expect(staging.discardFiles.mock.calls).toEqual([[[journal.path, capture.path]]]);
  });

  it("are left to the draft when the message comes back", () => {
    const refused = message("api", "read this");
    copies.expect(refused);
    copies.forget(refused);
    copies.hear(read("api", "read this"));
    copies.hear(done("api"));
    expect(staging.discardFiles).not.toHaveBeenCalled();
  });

  it("wait for the recipients that can still be sent the message again", () => {
    const served = message("api", "look");
    const refused = message("web", "look");
    copies.expect(served);
    copies.expect(refused);
    copies.accept(served);
    copies.refuse(refused);
    copies.hear(read("api", "look"));
    copies.hear(done("api"));
    copies.hear(read("web", "look"));
    copies.hear(done("web"));
    expect(staging.discardFiles).not.toHaveBeenCalled();
    copies.release(refused);
    expect(staging.discardFiles.mock.calls).toEqual([[[journal.path]]]);
  });

  it("go when the session passes over the message and reads the next one", () => {
    const passedOver = message("api", "one");
    copies.expect(passedOver);
    copies.accept(passedOver);
    copies.expect(message("api", "two", [capture]));
    copies.hear(read("api", "two"));
    expect(staging.discardFiles.mock.calls).toEqual([[[journal.path]]]);
  });

  it("stay while the session may still read the message after the current one", () => {
    const first = message("api", "one");
    const second = message("api", "two", [capture]);
    copies.expect(first);
    copies.expect(second);
    copies.accept(second);
    copies.accept(first);
    copies.hear(read("api", "one"));
    copies.hear(done("api"));
    expect(staging.discardFiles.mock.calls).toEqual([[[journal.path]]]);
  });

  it("are handed over once the daemon has taken the message", () => {
    copies.accept(message("api", "read this"));
    copies.accept(message("api", "no file", []));
    expect(staging.handOverFiles.mock.calls).toEqual([[[journal.path]]]);
  });
});
