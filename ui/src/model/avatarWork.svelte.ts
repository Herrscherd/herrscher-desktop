import type { Failure } from "../daemon";
import { type Language, translator } from "../i18n";
import { pluginRead } from "../verbs/call";
import { avatarGenerateCall, avatarStoreCall, parseStoredAvatar, parseTries } from "./agentStudio";
import { pickAvatarFile } from "./avatarFile";
import { whileBusy } from "./busy";

export interface AvatarTarget {
  name: string;
  fill: (avatar: string) => void;
}

export class AvatarWork {
  readonly #language: Language;
  readonly #target: () => AvatarTarget;
  #busy = $state(false);
  #failure = $state.raw<Failure | null>(null);

  constructor(language: Language, target: () => AvatarTarget) {
    this.#language = language;
    this.#target = target;
  }

  get busy(): boolean {
    return this.#busy;
  }

  get failure(): Failure | null {
    return this.#failure;
  }

  generate(prompt: string, from: string | null): Promise<boolean> {
    const { name } = this.#target();
    return this.#whileBusy(async () => {
      const call = avatarGenerateCall(name, prompt, from);
      const made = await pluginRead(call, this.#language, parseTries);
      this.#failure = made.ok ? null : made.failure;
      return made.ok;
    });
  }

  async store(file: string): Promise<void> {
    if (this.#busy) {
      return;
    }
    const target = this.#target();
    await this.#whileBusy(() => this.#storeFor(target, file));
  }

  async choose(): Promise<void> {
    if (this.#busy) {
      return;
    }
    const target = this.#target();
    const t = translator(this.#language);
    await this.#whileBusy(async () => {
      const picked = await pickAvatarFile(t("agents.image.choose"), t("agents.image.kinds"));
      if (!picked.ok) {
        this.#failure = picked.failure;
      } else if (picked.file !== null) {
        await this.#storeFor(target, picked.file);
      }
    });
  }

  async #storeFor({ name, fill }: AvatarTarget, file: string): Promise<void> {
    const call = avatarStoreCall(name, file);
    const stored = await pluginRead(call, this.#language, parseStoredAvatar);
    this.#failure = stored.ok ? null : stored.failure;
    if (stored.ok) {
      fill(stored.value);
    }
  }

  #whileBusy<T>(task: () => Promise<T>): Promise<T> {
    return whileBusy((busy) => {
      this.#busy = busy;
    }, task);
  }
}
