<script lang="ts">
import { untrack } from "svelte";
import DaemonSection from "../src/features/DaemonSection.svelte";
import type { Language } from "../src/i18n";
import { provideLocale } from "../src/i18n/context";
import { Text } from "../src/lib/ui";
import type { DaemonResource } from "../src/model/daemonResource.svelte";

interface Props {
  language: Language;
  resource: DaemonResource<string[]>;
  emptyReplacesContent?: boolean;
  paddingCss?: string;
}

const { language, resource, emptyReplacesContent = false, paddingCss }: Props = $props();
provideLocale(untrack(() => language));
</script>

<DaemonSection
  {resource}
  loadingKey="memory.loading"
  offlineKey="memory.offline"
  staleKey="memory.stale"
  readKey="memory.lastRead"
  emptyKey="memory.none"
  isEmpty={(items) => items.length === 0}
  {emptyReplacesContent}
  {...(paddingCss === undefined ? {} : { paddingCss })}
>
  {#snippet content(items)}
    <Text>[content]{items.join(", ")}</Text>
  {/snippet}
</DaemonSection>
