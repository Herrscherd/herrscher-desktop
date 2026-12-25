import type { Written } from "./draft.svelte";

export interface QueuedMessage {
  session: string;
  text: string;
}

export interface HeldMessage extends Written {
  session: string;
}

export function queuedTexts(messages: QueuedMessage[], session: string): string[] {
  return messages.filter((message) => message.session === session).map((message) => message.text);
}

export function settleQueued(
  messages: QueuedMessage[],
  session: string,
  text: string,
): QueuedMessage[] {
  const index = messages.findIndex(
    (message) => message.session === session && message.text === text,
  );
  return index === -1 ? messages : messages.filter((_, position) => position !== index);
}
