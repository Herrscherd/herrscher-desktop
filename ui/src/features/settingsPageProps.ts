import type { HealthSource } from "../model/health.svelte";
import type { SessionForm } from "../model/newSession";
import type { Registry } from "../model/registry.svelte";

export interface SettingsPageProps {
  registry: Registry;
  daemonOnline: boolean;
  health: HealthSource;
  ondraft: (form: SessionForm) => void;
  onterminal: (session: string) => void;
}
