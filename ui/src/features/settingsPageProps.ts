import type { HealthSource } from "../model/health.svelte";
import type { Registry } from "../model/registry.svelte";

export interface SettingsPageProps {
  registry: Registry;
  daemonOnline: boolean;
  health: HealthSource;
}
