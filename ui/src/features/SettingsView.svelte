<script lang="ts">
import { useLocale } from "../i18n/context";
import { ArrowLeft, Button, Dot, Kbd, ListItem, Pane, ScrollArea, Sidebar, Stack, Text } from "../lib/ui";
import { defaultSettingsSection, type SettingsSection } from "../model/settings";
import ApprovalsSettings from "./ApprovalsSettings.svelte";
import HostsSettings from "./HostsSettings.svelte";
import McpSettings from "./McpSettings.svelte";
import MemorySettings from "./MemorySettings.svelte";
import PrivacySettings from "./PrivacySettings.svelte";
import ProvidersSettings from "./ProvidersSettings.svelte";
import SkillsSettings from "./SkillsSettings.svelte";
import WorktreesSettings from "./WorktreesSettings.svelte";

interface Props {
  version: string;
  daemonOnline: boolean;
  initialSection?: SettingsSection;
  onclose: () => void;
}

let {
  version,
  daemonOnline,
  initialSection = defaultSettingsSection,
  onclose,
}: Props = $props();

const { t } = useLocale();
let section = $state<SettingsSection>(initialSection);

$effect(() => {
  section = initialSection;
});
</script>

<Pane label={t("settings.label")}>
  {#snippet header()}
    <Text as="h2" size="md" weight={600}>{t("settings.title")}</Text>
  {/snippet}
  <Stack direction="row" align="stretch" grow>
    <Sidebar label={t("settings.navLabel")}>
      {#snippet header()}
        <Stack direction="row" gap={2} align="center">
          <Button variant="ghost" size="sm" icon={ArrowLeft} onclick={onclose}>{t("settings.back")}</Button>
          <Kbd>{t("keys.escape")}</Kbd>
        </Stack>
      {/snippet}
      <Text size="xs" tone="di">{t("settings.group.agents")}</Text>
      <ListItem
        active={section === "providers"}
        onclick={() => {
          section = "providers";
        }}
      >
        <Text size="sm" tone="fg">{t("settings.nav.providers")}</Text>
      </ListItem>
      <ListItem
        active={section === "skills"}
        onclick={() => {
          section = "skills";
        }}
      >
        <Text size="sm" tone="fg">{t("settings.nav.skills")}</Text>
      </ListItem>
      <ListItem
        active={section === "mcp"}
        onclick={() => {
          section = "mcp";
        }}
      >
        <Text size="sm" tone="fg">{t("settings.nav.mcp")}</Text>
      </ListItem>
      <ListItem
        active={section === "memory"}
        onclick={() => {
          section = "memory";
        }}
      >
        <Text size="sm" tone="fg">{t("settings.nav.memory")}</Text>
      </ListItem>
      <Text size="xs" tone="di">{t("settings.group.execution")}</Text>
      <ListItem
        active={section === "approvals"}
        onclick={() => {
          section = "approvals";
        }}
      >
        <Text size="sm" tone="fg">{t("settings.nav.approvals")}</Text>
      </ListItem>
      <ListItem
        active={section === "hosts"}
        onclick={() => {
          section = "hosts";
        }}
      >
        <Text size="sm" tone="fg">{t("settings.nav.hosts")}</Text>
      </ListItem>
      <ListItem
        active={section === "worktrees"}
        onclick={() => {
          section = "worktrees";
        }}
      >
        <Text size="sm" tone="fg">{t("settings.nav.worktrees")}</Text>
      </ListItem>
      <Text size="xs" tone="di">{t("settings.group.sharing")}</Text>
      <ListItem
        active={section === "privacy"}
        onclick={() => {
          section = "privacy";
        }}
      >
        <Text size="sm" tone="fg">{t("settings.nav.privacy")}</Text>
      </ListItem>
      {#snippet footer()}
        {#if version !== ""}
          <Stack direction="row" gap={2} align="center">
            <Dot tone="ok" />
            <Text size="xs" tone="mu" truncate>{t("settings.footer.daemon", { version })}</Text>
          </Stack>
        {/if}
      {/snippet}
    </Sidebar>
    <ScrollArea label={t("settings.label")}>
      <Stack direction="column" padding={4}>
        {#if section === "providers"}
          <ProvidersSettings {daemonOnline} />
        {:else if section === "skills"}
          <SkillsSettings {daemonOnline} />
        {:else if section === "memory"}
          <MemorySettings {daemonOnline} />
        {:else if section === "mcp"}
          <McpSettings {daemonOnline} />
        {:else if section === "approvals"}
          <ApprovalsSettings />
        {:else if section === "hosts"}
          <HostsSettings {daemonOnline} />
        {:else if section === "worktrees"}
          <WorktreesSettings {daemonOnline} />
        {:else if section === "privacy"}
          <PrivacySettings {daemonOnline} />
        {/if}
      </Stack>
    </ScrollArea>
  </Stack>
</Pane>
