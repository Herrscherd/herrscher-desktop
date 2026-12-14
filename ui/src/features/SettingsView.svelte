<script lang="ts">
import { useLocale } from "../i18n/context";
import { ArrowLeft, Button, Dot, Kbd, ListItem, Pane, ScrollArea, Sidebar, Stack, Text } from "../lib/ui";
import type { Registry } from "../model/registry.svelte";
import AppearanceSettings from "./AppearanceSettings.svelte";
import ApprovalsSettings from "./ApprovalsSettings.svelte";
import BlockScreen from "./BlockScreen.svelte";
import HealthSettings from "./HealthSettings.svelte";
import HostsSettings from "./HostsSettings.svelte";
import McpSettings from "./McpSettings.svelte";
import MemorySettings from "./MemorySettings.svelte";
import PluginSettingsForm from "./PluginSettingsForm.svelte";
import PrivacySettings from "./PrivacySettings.svelte";
import ProvidersSettings from "./ProvidersSettings.svelte";
import SkillsSettings from "./SkillsSettings.svelte";
import UserAppsSettings from "./UserAppsSettings.svelte";
import WorktreesSettings from "./WorktreesSettings.svelte";

interface Props {
  registry: Registry;
  version: string;
  daemonOnline: boolean;
  onclose: () => void;
}

let { registry, version, daemonOnline, onclose }: Props = $props();

const { t, label } = useLocale();
const section = $derived(registry.route.params.section ?? "hosts");
const pluginPage = $derived(registry.settingsScreen(section));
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
      {#each registry.settings as group (group.key)}
        <Text size="xs" tone="di">{t(group.key)}</Text>
        {#each group.sections as item (item.id)}
          <ListItem
            active={section === item.id}
            onclick={() => {
              registry.open(item.route);
            }}
          >
            <Text size="sm" tone="fg">{label(item.text)}</Text>
          </ListItem>
        {/each}
      {/each}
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
          <ProvidersSettings {registry} {daemonOnline} />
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
        {:else if section === "health"}
          <HealthSettings {daemonOnline} />
        {:else if section === "appearance"}
          <AppearanceSettings {registry} />
        {:else if section === "apps"}
          <UserAppsSettings {registry} {daemonOnline} />
        {:else}
          <BlockScreen kind={pluginPage === null ? "" : pluginPage.kind} root={pluginPage === null ? null : pluginPage.root} params={{}} {registry} />
          {#if pluginPage !== null}
            {#key section}
              <PluginSettingsForm kind={pluginPage.kind} keys={pluginPage.settings} />
            {/key}
          {/if}
        {/if}
      </Stack>
    </ScrollArea>
  </Stack>
</Pane>
