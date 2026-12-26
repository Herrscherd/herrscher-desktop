import { describe, expect, it } from "vitest";
import {
  Dictation,
  type SpeechRecognizer,
  speechRecognizerOf,
  withHeard,
} from "./dictation.svelte";

class FakeRecognizer implements SpeechRecognizer {
  static last: FakeRecognizer | null = null;
  lang = "";
  continuous = false;
  interimResults = true;
  onresult: SpeechRecognizer["onresult"] = null;
  onerror: SpeechRecognizer["onerror"] = null;
  onend: SpeechRecognizer["onend"] = null;
  state = "idle";

  constructor() {
    FakeRecognizer.last = this;
  }

  start() {
    this.state = "listening";
  }

  stop() {
    this.state = "stopped";
    this.onend?.();
  }

  abort() {
    this.state = "aborted";
    this.onerror?.({ error: "aborted" });
    this.onend?.();
  }
}

class BrokenRecognizer extends FakeRecognizer {
  override start() {
    throw new Error("no microphone");
  }
}

function listening() {
  const heard: string[] = [];
  const dictation = new Dictation(FakeRecognizer);
  dictation.toggle("fr", (phrase) => heard.push(phrase));
  const recognizer = FakeRecognizer.last;
  if (recognizer === null) {
    throw new Error("the dictation never listened");
  }
  return { dictation, heard, recognizer };
}

function phrase(transcript: string, isFinal: boolean) {
  return { isFinal, 0: { transcript } };
}

describe("speechRecognizerOf", () => {
  it("finds the recognizer under either name, and none when the webview has none", () => {
    expect(speechRecognizerOf({ SpeechRecognition: FakeRecognizer })).toBe(FakeRecognizer);
    expect(speechRecognizerOf({ webkitSpeechRecognition: FakeRecognizer })).toBe(FakeRecognizer);
    expect(speechRecognizerOf({})).toBeNull();
  });
});

describe("withHeard", () => {
  it.each([
    ["", " bonjour ", "bonjour"],
    ["Lis le client", "puis le serveur", "Lis le client puis le serveur"],
    ["Lis le client\n", "puis", "Lis le client\npuis"],
    ["Lis", "  ", "Lis"],
  ])("adds to %o what was heard", (draft, heard, expected) => {
    expect(withHeard(draft, heard)).toBe(expected);
  });
});

describe("Dictation", () => {
  it("is unavailable without a recognizer", () => {
    const dictation = new Dictation(null);
    dictation.toggle("fr", () => undefined);
    expect([dictation.available, dictation.listening]).toEqual([false, false]);
  });

  it("listens in the language of the app and hands over each finished phrase once", () => {
    const { heard, recognizer } = listening();
    expect(recognizer.lang).toBe("fr-FR");
    recognizer.onresult?.({ resultIndex: 0, results: [phrase("lis le", false)] });
    recognizer.onresult?.({ resultIndex: 0, results: [phrase("lis le client", true)] });
    recognizer.onresult?.({
      resultIndex: 1,
      results: [phrase("lis le client", true), phrase(" puis le serveur", true)],
    });
    expect(heard).toEqual(["lis le client", "puis le serveur"]);
  });

  it("stops on the second press", () => {
    const { dictation, recognizer } = listening();
    dictation.toggle("fr", () => undefined);
    expect([recognizer.state, dictation.listening]).toEqual(["stopped", false]);
  });

  it("keeps the last phrase, which comes once the microphone is released", () => {
    const { dictation, heard, recognizer } = listening();
    recognizer.stop = () => undefined;
    dictation.toggle("fr", () => undefined);
    recognizer.onresult?.({ resultIndex: 0, results: [phrase("fin", true)] });
    recognizer.onend?.();
    expect([heard, dictation.listening]).toEqual([["fin"], false]);
  });

  it("hears nothing more once cancelled", () => {
    const { dictation, heard, recognizer } = listening();
    dictation.cancel();
    recognizer.onresult?.({ resultIndex: 0, results: [phrase("trop tard", true)] });
    expect([recognizer.state, dictation.listening, dictation.failure, heard]).toEqual([
      "aborted",
      false,
      null,
      [],
    ]);
  });

  it.each([
    ["not-allowed", "refused"],
    ["service-not-allowed", "refused"],
    ["network", "failed"],
    ["no-speech", null],
  ])("tells %s apart", (error, failure) => {
    const { dictation, recognizer } = listening();
    recognizer.onerror?.({ error });
    recognizer.onend?.();
    expect([dictation.failure, dictation.listening]).toEqual([failure, false]);
  });

  it("forgets a refusal once cancelled, so the next session does not show it", () => {
    const { dictation, recognizer } = listening();
    recognizer.onerror?.({ error: "not-allowed" });
    recognizer.onend?.();
    dictation.cancel();
    expect(dictation.failure).toBeNull();
  });

  it("says so when the microphone cannot be opened", () => {
    const dictation = new Dictation(BrokenRecognizer);
    dictation.toggle("fr", () => undefined);
    expect([dictation.failure, dictation.listening]).toEqual(["failed", false]);
  });
});
