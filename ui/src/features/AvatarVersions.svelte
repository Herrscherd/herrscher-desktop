<script lang="ts">
import { useLocale } from "../i18n/context";
import { Button, History, Icon, ListItem, Popover, Stack, Text } from "../lib/ui";
import { avatarVersionsCall, parseVersions } from "../model/agentStudio";
import { daemonResource } from "../model/daemonResource.svelte";
import { formatDateTime } from "../model/format";
import { pluginRead } from "../verbs/call";
import AgentMonogram from "./AgentMonogram.svelte";

interface Props {
  name: string;
  color: string;
  savedAvatar: string;
  online: boolean;
  onpick: (avatar: string) => void;
}

let { name, color, savedAvatar, online, onpick }: Props = $props();

const { language, t } = useLocale();
let open = $state(false);
let wrapper = $state<HTMLDivElement | undefined>(undefined);
const versions = daemonResource(() => pluginRead(avatarVersionsCall(name), language, parseVersions), {
  online: () => online,
  key: () => [name, savedAvatar].join("\n"),
});
const count = $derived(versions.value?.length ?? 0);

function pick(avatar: string) {
  open = false;
  onpick(avatar);
}
</script>

{#if versions.value !== null && count > 0}
  <Popover bind:wrapper fixed {open} label={t("agents.image.versionsLabel")} width={260} onclose={() => { open = false; }}>
    {#snippet trigger()}
      <Button variant="ghost" size="sm" loose expanded={open} onclick={() => { open = !open; }}>
        <Icon glyph={History} size={13} />
        {t(count === 1 ? "agents.image.versions.one" : "agents.image.versions.many", { count })}
      </Button>
    {/snippet}
    <Stack direction="column" paddingCss="var(--space-6)">
      {#each versions.value as version (version.value)}
        <ListItem dense onclick={() => pick(version.value)}>
          <AgentMonogram {name} {color} avatar={version.value} size={20} />
          <Text size="sm" tone="tx" truncate>{version.createdAt === "" ? version.value : formatDateTime(language, version.createdAt)}</Text>
        </ListItem>
      {/each}
    </Stack>
  </Popover>
{/if}
