<script lang="ts">
import type { MessageKey } from "../i18n";
import { useLocale } from "../i18n/context";
import { SettingRow, Stack, Switch, Text } from "../lib/ui";
import { type BuiltinNotice, builtinNotices } from "../model/notifications";
import type { Registry } from "../model/registry.svelte";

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
</script>

<Stack direction="column" gap={5}>
  <Stack direction="column" gap={2}>
    <Text as="h2" size="lg" weight={600}>{t("settings.nav.notifications")}</Text>
    <Text size="sm" tone="mu">{t("notices.description")}</Text>
  </Stack>

  <Stack direction="column" gap={2}>
    <Text as="h3" size="sm" weight={600}>{t("notifications.byEvent")}</Text>
    <Text size="xs" tone="mu">{t("notifications.byEventHint")}</Text>
  </Stack>

  {#each builtinNotices as category (category)}
    <SettingRow title={t(noticeLabels[category])}>
      {#snippet control()}
        <Switch
          checked={!registry.mutedNotices.includes(category)}
          label={t(noticeLabels[category])}
          onchange={(on) => void registry.setNoticeMuted(category, !on)}
        />
      {/snippet}
    </SettingRow>
  {/each}
</Stack>
