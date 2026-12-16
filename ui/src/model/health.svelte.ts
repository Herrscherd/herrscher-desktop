import { runCommand } from "../daemon";
import type { Language } from "../i18n";
import { type GatewayCheck, gatewayChecksOf } from "./gateways";
import {
  type HealthGroup,
  type HealthSnapshot,
  type KindCheck,
  kindsOfGroup,
  parseHealth,
} from "./health";
import type { Reading } from "./listing";
import type { SelfToolsCheck } from "./mcp";
import { readingOfSignal, readSignal, type SignalFault, type SignalReading } from "./signals";

export interface HealthTiming {
  sentAt: number;
  receivedAt: number;
}

const healthArgv = ["health", "--json"];

function snapshotOf(text: string): HealthSnapshot | null {
  const snapshot = parseHealth(text);
  return snapshot !== null && snapshot.daemon.version !== "" ? snapshot : null;
}

export class HealthSource {
  snapshot = $state.raw<HealthSnapshot | null>(null);
  fault = $state.raw<SignalFault | null>(null);
  timing = $state.raw<HealthTiming | null>(null);
  #flight: Promise<SignalReading<HealthSnapshot>> | null = null;

  get latencyMs(): number | null {
    return this.timing === null ? null : this.timing.receivedAt - this.timing.sentAt;
  }

  get gatewayChecks(): GatewayCheck[] {
    return this.snapshot === null ? [] : gatewayChecksOf(this.snapshot);
  }

  refresh(language: Language): Promise<SignalReading<HealthSnapshot>> {
    this.#flight ??= this.#request(language).finally(() => {
      this.#flight = null;
    });
    return this.#flight;
  }

  async readSnapshot(language: Language): Promise<Reading<HealthSnapshot>> {
    return readingOfSignal(await this.refresh(language));
  }

  async readKinds(language: Language, group: HealthGroup): Promise<Reading<KindCheck[]>> {
    const read = await this.readSnapshot(language);
    return read.ok ? { ok: true, value: kindsOfGroup(read.value, group) } : read;
  }

  async readGatewayChecks(language: Language): Promise<Reading<GatewayCheck[]>> {
    const read = await this.readSnapshot(language);
    return read.ok ? { ok: true, value: gatewayChecksOf(read.value) } : read;
  }

  async readSelfTools(language: Language): Promise<Reading<SelfToolsCheck>> {
    const read = await this.readSnapshot(language);
    if (!read.ok) {
      return read;
    }
    return read.value.selfTools === null
      ? { ok: false, failure: { code: "reply_unreadable", detail: "health" } }
      : { ok: true, value: read.value.selfTools };
  }

  async #request(language: Language): Promise<SignalReading<HealthSnapshot>> {
    const sentAt = Date.now();
    const outcome = await runCommand(healthArgv, language);
    const receivedAt = Date.now();
    const reading = readSignal(outcome, snapshotOf, "health");
    this.timing = { sentAt, receivedAt };
    if (reading.ok) {
      this.snapshot = reading.value;
      this.fault = null;
    } else {
      this.fault = reading.fault;
    }
    return reading;
  }
}
