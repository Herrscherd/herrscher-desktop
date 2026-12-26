import type { Language } from "../i18n";

export type DictationFailure = "refused" | "failed";

interface HeardPhrase {
  readonly isFinal: boolean;
  readonly 0?: { readonly transcript: string };
}

interface HeardEvent {
  readonly resultIndex: number;
  readonly results: ArrayLike<HeardPhrase>;
}

export interface SpeechRecognizer {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((event: HeardEvent) => void) | null;
  onerror: ((event: { readonly error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}

export type SpeechRecognizerClass = new () => SpeechRecognizer;

const recognizerNames = ["SpeechRecognition", "webkitSpeechRecognition"] as const;
const silentErrors: ReadonlySet<string> = new Set(["no-speech", "aborted"]);
const refusals: ReadonlySet<string> = new Set(["not-allowed", "service-not-allowed"]);
const spokenLocales: Record<Language, string> = { fr: "fr-FR", en: "en-US" };

export function speechRecognizerOf(scope: object): SpeechRecognizerClass | null {
  for (const name of recognizerNames) {
    const candidate: unknown = Reflect.get(scope, name);
    if (typeof candidate === "function") {
      return candidate as SpeechRecognizerClass;
    }
  }
  return null;
}

export function withHeard(draft: string, heard: string): string {
  const phrase = heard.trim();
  if (phrase === "") {
    return draft;
  }
  return draft === "" || /\s$/.test(draft) ? `${draft}${phrase}` : `${draft} ${phrase}`;
}

function finishedPhrases({ results, resultIndex }: HeardEvent): string {
  return Array.from(results)
    .slice(resultIndex)
    .filter((phrase) => phrase.isFinal)
    .map((phrase) => phrase[0]?.transcript.trim() ?? "")
    .filter((phrase) => phrase !== "")
    .join(" ");
}

export class Dictation {
  listening = $state(false);
  failure = $state<DictationFailure | null>(null);
  readonly #recognizerClass: SpeechRecognizerClass | null;
  #recognizer: SpeechRecognizer | null = null;

  constructor(recognizerClass: SpeechRecognizerClass | null) {
    this.#recognizerClass = recognizerClass;
  }

  get available(): boolean {
    return this.#recognizerClass !== null;
  }

  toggle(language: Language, onheard: (phrase: string) => void) {
    if (this.listening) {
      this.#recognizer?.stop();
      return;
    }
    this.#listen(language, onheard);
  }

  cancel() {
    const recognizer = this.#recognizer;
    this.#release();
    this.failure = null;
    recognizer?.abort();
  }

  #listen(language: Language, onheard: (phrase: string) => void) {
    if (this.#recognizerClass === null) {
      return;
    }
    const recognizer = new this.#recognizerClass();
    recognizer.lang = spokenLocales[language];
    recognizer.continuous = true;
    recognizer.interimResults = false;
    recognizer.onresult = (event) => {
      const phrase = finishedPhrases(event);
      if (phrase !== "" && this.#recognizer === recognizer) {
        onheard(phrase);
      }
    };
    recognizer.onerror = ({ error }) => {
      if (this.#recognizer === recognizer && !silentErrors.has(error)) {
        this.failure = refusals.has(error) ? "refused" : "failed";
      }
    };
    recognizer.onend = () => {
      if (this.#recognizer === recognizer) {
        this.#release();
      }
    };
    this.failure = null;
    this.#recognizer = recognizer;
    this.listening = true;
    try {
      recognizer.start();
    } catch {
      this.#release();
      this.failure = "failed";
    }
  }

  #release() {
    this.#recognizer = null;
    this.listening = false;
  }
}
