<script lang="ts">
import type { MessageKey } from "../i18n";
import { useLocale } from "../i18n/context";
import { Switch, Text } from "../lib/ui";
import { type BuiltinNotice, builtinNotices } from "../model/notifications";
import type { Registry } from "../model/registry.svelte";
import SettingsPageHead from "./SettingsPageHead.svelte";

interface Props {
  registry: Registry;
}

let { registry }: Props = $props();

const { t } = useLocale();
const noticeLabels: Record<BuiltinNotice, MessageKey> = {
  approval: "notices.builtin.approval",
  "send.failed": "notices.builtin.sendFailed",
  "send.refused": "notices.builtin.sendRefused",
};
const noticeHints: Partial<Record<BuiltinNotice, MessageKey>> = {
  approval: "notices.builtin.approvalHint",
};
</script>

<SettingsPageHead title={t("settings.nav.notifications")} description={t("notices.description")} />

<div class="byEvent">
  <Text as="h2" size="md" weight={500} tone="mu" leading="body">{t("notifications.byEvent")}</Text>
  <Text size="xs" tone="di">{t("notifications.byEventHint")}</Text>
</div>

<div class="card">
  <div class="columns">
    <span class="event grow">
      <Text size="xs" tone="mu">{t("notifications.column.event")}</Text>
    </span>
    <span class="column">
      <Text size="xs" tone="mu">{t("notifications.column.desktop")}</Text>
    </span>
  </div>
  {#each builtinNotices as category (category)}
    {@const hint = noticeHints[category]}
    <div class="line">
      <div class="event grow">
        <Text tone="fg" leading="body">{t(noticeLabels[category])}</Text>
        {#if hint !== undefined}
          <Text size="xs" tone="di">{t(hint)}</Text>
        {/if}
      </div>
      <span class="column">
        <Switch
          checked={!registry.mutedNotices.includes(category)}
          label={t(noticeLabels[category])}
          onchange={(on) => void registry.setNoticeMuted(category, !on)}
        />
      </span>
    </div>
  {/each}
</div>

<style>
  .byEvent {
    margin: 22px 0 8px;
    display: flex;
    align-items: center;
    gap: 8px;
  }

  .card {
    background: var(--card);
    border: 1px solid var(--line);
    border-radius: 10px;
    overflow: hidden;
  }

  .columns {
    height: 36px;
    padding: 0 14px;
    border-bottom: 1px solid var(--line);
    background: rgba(255, 255, 255, 0.015);
    display: flex;
    align-items: center;
  }

  .line {
    min-height: 48px;
    padding: 7px 14px;
    border-top: 1px solid var(--line);
    display: flex;
    align-items: center;
  }

  .event {
    min-width: 0;
    display: flex;
    flex-direction: column;
  }

  .grow {
    flex: 1 1 auto;
  }

  .column {
    width: 84px;
    flex: none;
    display: flex;
    align-items: center;
    justify-content: center;
  }
</style>
