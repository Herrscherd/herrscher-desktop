<script lang="ts">
import { useLocale } from "../i18n/context";
import { Button, FileText, NavRow, Popover, Stack, Store } from "../lib/ui";
import {
  type AgentStudio,
  parseSharedSouls,
  parseSoulTemplates,
  type SharedSoul,
  sharedSoulsCall,
  soulTemplatesCall,
} from "../model/agentStudio";
import { daemonResource } from "../model/daemonResource.svelte";
import { pluginRead } from "../verbs/call";
import SidebarHeading from "./SidebarHeading.svelte";

interface Props {
  studio: AgentStudio;
  online: boolean;
  onsoul: () => void;
  ontemplate: (template: string) => void;
}

let { studio, online, onsoul, ontemplate }: Props = $props();

const { language, t } = useLocale();
let choosing = $state(false);
let wrapper = $state<HTMLDivElement | undefined>(undefined);

const sharesSouls = $derived(studio.announced.has("sharedSouls"));
const offersTemplates = $derived(studio.announced.has("soulTemplates"));
const souls = daemonResource(() => pluginRead(sharedSoulsCall, language, parseSharedSouls), {
  online: () => online && sharesSouls,
});
const templates = daemonResource(() => pluginRead(soulTemplatesCall, language, parseSoulTemplates), {
  online: () => online && offersTemplates,
});

function readersOf({ agents }: SharedSoul): string {
  if (agents === null) {
    return t("agents.souls.everyAgent");
  }
  return t(agents === 1 ? "agents.souls.readers.one" : "agents.souls.readers.many", { count: agents });
}

function choose(template: string) {
  choosing = false;
  ontemplate(template);
}
</script>

{#if souls.value !== null || templates.value !== null}
  <SidebarHeading title={t("agents.souls.title")} spaced />
  <Stack direction="column" paddingCss="0 var(--space-6)">
    {#each souls.value ?? [] as soul (soul.name)}
      <NavRow label={soul.name} note={readersOf(soul)} glyph={FileText} mono onclick={onsoul} />
    {/each}
    {#if templates.value !== null}
      <Popover bind:wrapper open={choosing} label={t("agents.souls.templates")} width={260} align="start" filling onclose={() => { choosing = false; }}>
        {#snippet trigger()}
          <NavRow label={t("agents.souls.templates")} count={String(templates.value?.length ?? 0)} glyph={Store} expanded={choosing} onclick={() => { choosing = !choosing; }} />
        {/snippet}
        <Stack direction="column" paddingCss="var(--space-8)">
          {#each templates.value as template (template.name)}
            <Button variant="ghost" size="sm" onclick={() => choose(template.name)}>{template.name}</Button>
          {/each}
        </Stack>
      </Popover>
    {/if}
  </Stack>
{/if}
