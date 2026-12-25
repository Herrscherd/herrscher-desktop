import type { MessageKey, Translate } from "../i18n";
import type { Voice } from "../model/channelFeed";

const localAuthor = "you";

export function voiceLabel(voice: Voice, t: Translate): string {
  return voice.speaker === "human" && voice.name === localAuthor ? t("salon.you") : voice.name;
}

export function voiceLetter(voice: Voice, t: Translate): string {
  return voiceLabel(voice, t).charAt(0).toUpperCase();
}

export function typingText(names: readonly string[], t: Translate): string {
  const [first = "", second = ""] = names;
  if (names.length > 2) {
    return t("salon.typing.many", { count: names.length });
  }
  const key: MessageKey = names.length === 2 ? "salon.typing.two" : "salon.typing.one";
  return names.length === 2 ? t(key, { first, second }) : t(key, { name: first });
}
