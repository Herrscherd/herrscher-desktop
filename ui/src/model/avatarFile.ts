import { type AvatarFileCode, commands } from "../bridge/commands";
import type { Failure } from "../daemon";
import { fixtureRequested } from "../fixture/gate";
import { refusalOf, unexpected } from "./refusal";

export type AvatarPick = { ok: true; file: string | null } | { ok: false; failure: Failure };

const refusalCodes: Record<AvatarFileCode, true> = { not_unicode: true, picker_gone: true };

function failureOf(error: unknown): Failure {
  const { code, detail } = refusalOf(error, refusalCodes);
  return code === unexpected
    ? { code: "bridge_rejected", detail: String(error) }
    : { code, detail };
}

export async function pickAvatarFile(title: string, kinds: string): Promise<AvatarPick> {
  if (fixtureRequested()) {
    return { ok: true, file: null };
  }
  try {
    return { ok: true, file: await commands.pickAvatarFile(title, kinds) };
  } catch (error) {
    return { ok: false, failure: failureOf(error) };
  }
}
