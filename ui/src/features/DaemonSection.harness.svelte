<script lang="ts">
import { untrack } from "svelte";
import type { Language } from "../i18n";
import { provideLocale } from "../i18n/context";
import { Text } from "../lib/ui";
import type { DaemonResource } from "../model/daemonResource.svelte";
import DaemonSection from "./DaemonSection.svelte";

interface Props {
  language: Language;
  resource: DaemonResource<string[]>;
  daemonOnline: boolean;
}

const { language, resource, daemonOnline }: Props = $props();
provideLocale(untrack(() => language));
</script>

<DaemonSection
  {resource}
  {daemonOnline}
  loadingKey="memory.loading"
  offlineKey="memory.offline"
  staleKey="memory.stale"
  readKey="memory.lastRead"
  emptyKey="memory.none"
  isEmpty={(items) => items.length === 0}
>
  {#snippet content(items)}
    <Text>{items.join(", ")}</Text>
  {/snippet}
</DaemonSection>
