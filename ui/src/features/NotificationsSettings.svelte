<script lang="ts">
import type { MessageKey } from "../i18n";
import { useLocale } from "../i18n/context";
import { Card, Icon, Stack, Switch, Text } from "../lib/ui";
import type { IconGlyph } from "../lib/ui/icons";
import { CircleCheck, CircleX, GitMerge, Monitor, Send, ShieldUser, TriangleAlert } from "../lib/ui/icons";
import type { Tone } from "../lib/ui/tone";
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
  "turn.finished": "notices.builtin.turnFinished",
  "send.failed": "notices.builtin.sendFailed",
  "send.refused": "notices.builtin.sendRefused",
  "pr.merged": "notices.builtin.prMerged",
  "provider.fallback": "notices.builtin.providerFallback",
};
const noticeHints: Partial<Record<BuiltinNotice, MessageKey>> = {
  approval: "notices.builtin.approvalHint",
  "turn.finished": "notices.builtin.turnFinishedHint",
  "pr.merged": "notices.builtin.prMergedHint",
};
const noticeGlyphs: Record<BuiltinNotice, IconGlyph> = {
  approval: ShieldUser,
  "turn.finished": CircleCheck,
  "send.failed": CircleX,
  "send.refused": Send,
  "pr.merged": GitMerge,
  "provider.fallback": TriangleAlert,
};
const noticeTones: Record<BuiltinNotice, Tone> = {
  approval: "warn",
  "turn.finished": "ok",
  "send.failed": "err",
  "send.refused": "mu",
  "pr.merged": "mu",
  "provider.fallback": "warn",
};
</script>

<SettingsPageHead title={t("settings.nav.notifications")} description={t("notices.description")} descriptionWidth="560px" />

<Stack direction="row" align="center" gap={2} marginCss="var(--space-22) 0 var(--space-8)">
  <Text as="h2" size="md" weight={500} tone="mu" leading="body">{t("notifications.byEvent")}</Text>
  <Text size="xs" tone="di">{t("notifications.byEventHint")}</Text>
</Stack>

<Card flush>
  <Stack direction="row" align="center" height="var(--size-36)" paddingCss="0 var(--space-14)" sunk>
    <Stack grow>
      <Text size="xs" tone="mu">{t("notifications.column.event")}</Text>
    </Stack>
    <Stack basisCss="var(--size-84)" align="center" justify="center" direction="row" gap={1}>
      <Icon glyph={Monitor} size={12} tone="di" />
      <Text size="xs" tone="mu">{t("notifications.column.desktop")}</Text>
    </Stack>
  </Stack>
  {#each builtinNotices as category (category)}
    {@const hint = noticeHints[category]}
    <Stack direction="row" align="center" minHeight="var(--size-48)" paddingCss="var(--space-7) var(--space-14)" divided>
      <Stack basisCss="var(--size-26)" align="center" justify="center">
        <Icon glyph={noticeGlyphs[category]} size={14} tone={noticeTones[category]} />
      </Stack>
      <Stack grow>
        <Text tone="fg" leading="body">{t(noticeLabels[category])}</Text>
        {#if hint !== undefined}
          <Text size="xs" tone="di">{t(hint)}</Text>
        {/if}
      </Stack>
      <Stack basisCss="var(--size-84)" align="center" justify="center">
        <Switch
          checked={!registry.mutedNotices.includes(category)}
          label={t(noticeLabels[category])}
          onchange={(on) => void registry.setNoticeMuted(category, !on)}
        />
      </Stack>
    </Stack>
  {/each}
</Card>

<Stack marginCss="var(--space-14) 0 0">
  <Card flush>
    <Stack direction="row" align="center" minHeight="var(--size-48)" paddingCss="var(--space-7) var(--space-14)">
      <Stack grow>
        <Text tone="fg" leading="body">{t("notifications.away.title")}</Text>
        <Text size="xs" tone="di">{t("notifications.away.hint")}</Text>
      </Stack>
      <Stack basisCss="var(--size-84)" align="center" justify="center">
        <Switch
          checked={registry.turnsOnlyWhenAway}
          label={t("notifications.away.title")}
          onchange={(on) => void registry.setTurnsOnlyWhenAway(on)}
        />
      </Stack>
    </Stack>
    <Stack direction="row" align="center" minHeight="var(--size-48)" paddingCss="var(--space-7) var(--space-14)" divided>
      <Stack grow>
        <Text tone="fg" leading="body">{t("notifications.quiet.title")}</Text>
        <Text size="xs" tone="di">{t("notifications.quiet.hint")}</Text>
      </Stack>
      <Stack basisCss="var(--size-84)" align="center" justify="center">
        <Switch
          checked={registry.quietHours}
          label={t("notifications.quiet.title")}
          onchange={(on) => void registry.setQuietHours(on)}
        />
      </Stack>
    </Stack>
  </Card>
</Stack>
