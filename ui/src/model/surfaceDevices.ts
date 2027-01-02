import type { Language, Translate } from "../i18n";
import type { SurfaceDevice } from "./surfaceSettings";

function capabilityLabel(capability: string, t: Translate): string {
  if (capability === "captures") {
    return t("surfaces.devices.capability.captures");
  }
  if (capability === "input") {
    return t("surfaces.devices.capability.input");
  }
  return capability;
}

export function deviceDescription(
  device: SurfaceDevice,
  language: Language,
  t: Translate,
): string | undefined {
  if (device.kind === "emulator") {
    return device.host === null
      ? t("surfaces.devices.emulator.onDemand")
      : t("surfaces.devices.emulator.onHost", { host: device.host });
  }
  if (device.transport === null) {
    return undefined;
  }
  if (device.capabilities.length === 0) {
    return t("surfaces.devices.phoneTransport", { transport: device.transport });
  }
  const abilities = new Intl.ListFormat(language, { style: "long", type: "conjunction" }).format(
    device.capabilities.map((capability) => capabilityLabel(capability, t)),
  );
  return t("surfaces.devices.phone", { transport: device.transport, abilities });
}
