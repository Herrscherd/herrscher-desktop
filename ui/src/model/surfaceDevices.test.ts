import { describe, expect, it } from "vitest";
import type { Translate } from "../i18n";
import { deviceDescription } from "./surfaceDevices";
import type { SurfaceDevice } from "./surfaceSettings";

const translate = ((key: string, params?: Record<string, string | number>) =>
  `${key}${params === undefined ? "" : JSON.stringify(params)}`) as Translate;

const phone: SurfaceDevice = {
  id: "pixel9",
  name: "Pixel 9",
  kind: "phone",
  state: "paired",
  transport: "adb",
  host: null,
  capabilities: ["captures", "input"],
};

describe("deviceDescription", () => {
  it("compose le transport et les capacités d'un téléphone", () => {
    expect(deviceDescription(phone, "en", translate)).toBe(
      'surfaces.devices.phone{"transport":"adb","abilities":"surfaces.devices.capability.captures and surfaces.devices.capability.input"}',
    );
  });

  it("dit seulement le transport quand aucune capacité n'est servie", () => {
    expect(deviceDescription({ ...phone, capabilities: [] }, "en", translate)).toBe(
      'surfaces.devices.phoneTransport{"transport":"adb"}',
    );
  });

  it("ne décrit pas un téléphone sans transport", () => {
    expect(deviceDescription({ ...phone, transport: null }, "en", translate)).toBeUndefined();
  });

  it("dit l'hôte d'un émulateur, ou seulement la demande sans hôte", () => {
    const emulator: SurfaceDevice = {
      ...phone,
      id: "android-emulator",
      kind: "emulator",
      state: "available",
      transport: null,
      host: "build1",
      capabilities: [],
    };
    expect(deviceDescription(emulator, "en", translate)).toBe(
      'surfaces.devices.emulator.onHost{"host":"build1"}',
    );
    expect(deviceDescription({ ...emulator, host: null }, "en", translate)).toBe(
      "surfaces.devices.emulator.onDemand",
    );
  });
});
