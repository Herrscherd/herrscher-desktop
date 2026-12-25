export interface DictationResult {
  readonly isFinal: boolean;
  readonly 0: { readonly transcript: string } | undefined;
}

export interface DictationEvent {
  readonly resultIndex: number;
  readonly results: ArrayLike<DictationResult>;
}

export interface Dictation {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((event: DictationEvent) => void) | null;
  onend: (() => void) | null;
  onerror: ((event: { readonly error: string }) => void) | null;
  start: () => void;
  abort: () => void;
}

type DictationConstructor = new () => Dictation;

interface DictationHost {
  SpeechRecognition?: DictationConstructor;
  webkitSpeechRecognition?: DictationConstructor;
}

export function dictationOf(host: DictationHost): DictationConstructor | null {
  return host.SpeechRecognition ?? host.webkitSpeechRecognition ?? null;
}

export function dictatedText(event: DictationEvent): string {
  return Array.from(event.results)
    .slice(event.resultIndex)
    .filter((result) => result.isFinal)
    .map((result) => result[0]?.transcript.trim() ?? "")
    .filter((spoken) => spoken !== "")
    .join(" ");
}

export function appendDictated(draft: string, spoken: string): string {
  if (spoken === "" || draft === "" || /\s$/.test(draft)) {
    return `${draft}${spoken}`;
  }
  return `${draft} ${spoken}`;
}
