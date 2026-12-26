import type { Language } from "../i18n";
import { pluginRead } from "../verbs/call";
import { bankAvatar } from "./avatarSource";
import { parseInstances, parsePage } from "./gallery";
import { type BankAddress, instancesCall, searchCall, wholeBank } from "./galleryArgv";
import type { Reading } from "./listing";

const imagesPerBank = 8;

async function addressesOf(family: string, language: Language): Promise<Reading<BankAddress[]>> {
  const instances = await pluginRead(instancesCall(family), language, parseInstances);
  return instances.ok
    ? { ok: true, value: instances.value.map(({ name }) => ({ family, bank: name })) }
    : instances;
}

async function avatarsIn(address: BankAddress, language: Language): Promise<Reading<string[]>> {
  const page = await pluginRead(
    searchCall(address, wholeBank, imagesPerBank, ""),
    language,
    parsePage,
  );
  return page.ok
    ? { ok: true, value: page.value.entries.map(({ image }) => bankAvatar(address, image.hash)) }
    : page;
}

export async function loadBankAvatars(
  families: readonly string[],
  language: Language,
): Promise<Reading<string[]>> {
  const avatars: string[] = [];
  for (const family of families) {
    const addresses = await addressesOf(family, language);
    if (!addresses.ok) {
      return addresses;
    }
    for (const address of addresses.value) {
      const found = await avatarsIn(address, language);
      if (!found.ok) {
        return found;
      }
      avatars.push(...found.value);
    }
  }
  return { ok: true, value: avatars };
}
