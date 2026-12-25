import { getContext, setContext } from "svelte";
import type { Language } from "../i18n";
import { pluginRead } from "../verbs/call";
import { type AgentStudio, avatarContentCall } from "./agentStudio";
import { type AvatarFrame, frameParams, sameFrame } from "./avatarFrame";
import { avatarIsImage } from "./avatarSource";
import { parseContent } from "./gallery";

function imageKey(avatar: string, frame: AvatarFrame | null): string {
  return JSON.stringify([avatar, sameFrame(frame, null) ? null : frame && frameParams(frame)]);
}

export class AvatarImages {
  #shown = $state<Record<string, string>>({});

  readonly #language: Language;
  readonly #studio: () => AgentStudio;
  readonly #wanted = new Set<string>();

  constructor(language: Language, studio: () => AgentStudio) {
    this.#language = language;
    this.#studio = studio;
  }

  want(avatar: string, frame: AvatarFrame | null): void {
    if (!avatarIsImage(avatar)) {
      return;
    }
    const framed = sameFrame(frame, null) ? null : frame;
    const call = avatarContentCall(this.#studio(), avatar.trim(), framed);
    const key = imageKey(avatar, framed);
    if (call !== null && !this.#wanted.has(key)) {
      this.#wanted.add(key);
      void this.#fetch(key, call);
    }
  }

  imageOf(avatar: string, frame: AvatarFrame | null): string | null {
    return this.#shown[imageKey(avatar, frame)] ?? this.#shown[imageKey(avatar, null)] ?? null;
  }

  async #fetch(key: string, call: Parameters<typeof pluginRead>[0]): Promise<void> {
    const content = await pluginRead(call, this.#language, parseContent);
    if (content.ok) {
      this.#shown[key] = content.value;
    } else {
      this.#wanted.delete(key);
    }
  }
}

const imagesKey = Symbol();

export function provideAvatarImages(images: AvatarImages): void {
  setContext(imagesKey, images);
}

export function avatarImages(): AvatarImages | null {
  return getContext<AvatarImages | undefined>(imagesKey) ?? null;
}
