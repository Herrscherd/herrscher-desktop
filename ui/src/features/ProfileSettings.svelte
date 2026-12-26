<script lang="ts">
import type { MessageKey } from "../i18n";
import { useLocale } from "../i18n/context";
import {
  ArrowDown,
  ArrowUp,
  Button,
  Card,
  DashedNote,
  Frozen,
  IconButton,
  Notice,
  SettingRow,
  Switch,
  TextField,
} from "../lib/ui";
import { maxLayouts, type ProfileIssue } from "../model/profile";
import type { Registry } from "../model/registry.svelte";
import SettingsSection from "./SettingsSection.svelte";

interface Props {
  registry: Registry;
}

let { registry }: Props = $props();

const { t } = useLocale();
const issueLabels: Record<ProfileIssue, MessageKey> = {
  corrupt: "profile.issue.corrupt",
  tooLarge: "profile.issue.tooLarge",
  future: "profile.issue.future",
};
let layoutName = $state("");
const layoutFull = $derived(registry.layouts.length >= maxLayouts);

function saveLayout() {
  if (!registry.canSaveLayout(layoutName)) {
    return;
  }
  void registry.saveLayout(layoutName);
  layoutName = "";
}
</script>

{#if registry.profileIssue !== null}
  <Notice lead={t(issueLabels[registry.profileIssue])} />
  {#if registry.profileIssue !== "future"}
    <Button variant="outline" size="sm" onclick={() => void registry.resetProfile()}>{t("profile.reset")}</Button>
  {/if}
{/if}
{#if registry.profileRefused}
  <Notice lead={t("profile.refused")} />
{/if}
<Frozen frozen={!registry.persistent}>
  <SettingsSection title={t("widgets.title")} description={t("widgets.description")}>
    {#if registry.orderedWidgets.length === 0}
      <DashedNote>{t("widgets.empty")}</DashedNote>
    {:else}
      <Card bare>
        {#each registry.orderedWidgets as widget, index (widget.key)}
          <SettingRow title={widget.title} divided={index > 0}>
            {#snippet control()}
              <IconButton glyph={ArrowUp} label={t("arrange.up")} onclick={() => void registry.moveWidget(widget.key, -1)} />
              <IconButton glyph={ArrowDown} label={t("arrange.down")} onclick={() => void registry.moveWidget(widget.key, 1)} />
              <Switch
                checked={!registry.profile.widgets.hidden.includes(widget.key)}
                label={widget.title}
                onchange={(shown) => void registry.setWidgetHidden(widget.key, !shown)}
              />
            {/snippet}
          </SettingRow>
        {/each}
      </Card>
    {/if}
  </SettingsSection>

  <SettingsSection title={t("layouts.title")} description={t("layouts.description")}>
    {#snippet actions()}
      <TextField bind:value={layoutName} label={t("layouts.name")} placeholder={t("layouts.name")} width="var(--size-220)" />
      <Button variant="outline" size="sm" disabled={!registry.canSaveLayout(layoutName)} onclick={saveLayout}>{t("layouts.save")}</Button>
    {/snippet}
    {#if layoutFull}
      <Notice lead={t("layouts.full")} />
    {/if}
    {#if registry.layouts.length === 0}
      <DashedNote>{t("layouts.empty")}</DashedNote>
    {:else}
      <Card bare>
        {#each registry.layouts as layout, index (layout.name)}
          <SettingRow title={layout.name} divided={index > 0}>
            {#snippet control()}
              <Button variant="ghost" size="sm" onclick={() => void registry.recallLayout(layout.name)}>{t("layouts.recall")}</Button>
              <Button variant="ghost" size="sm" onclick={() => void registry.deleteLayout(layout.name)}>{t("layouts.delete")}</Button>
            {/snippet}
          </SettingRow>
        {/each}
      </Card>
    {/if}
  </SettingsSection>
</Frozen>
