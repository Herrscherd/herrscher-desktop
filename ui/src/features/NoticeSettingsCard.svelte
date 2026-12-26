<script lang="ts">
import { useLocale } from "../i18n/context";
import type { NoticeSound } from "../lib/noticeSound";
import { noticeSounds } from "../lib/noticeSound";
import { Card, IconButton, Select, SettingRow, Switch, Volume2 } from "../lib/ui";
import { formatDuration } from "../model/duration";
import { durationSeconds } from "../model/executionDefaults";
import { failureText } from "../model/failure";
import { type QuietChange, type QuietSource, remindOptions } from "../model/quietHours.svelte";
import { elapsedSince, elapsedText } from "../model/time";

interface Props {
  quiet: QuietSource;
  daemonOnline: boolean;
  onlyWhenAway: boolean;
  sound: NoticeSound;
  onaway: (on: boolean) => void;
  onsound: (sound: NoticeSound) => void;
  onlisten: () => void;
}

let { quiet, daemonOnline, onlyWhenAway, sound, onaway, onsound, onlisten }: Props = $props();

const { language, t } = useLocale();
const settings = $derived(quiet.settings);
const frozen = $derived(settings === null || quiet.busy || !daemonOnline);
const unread = $derived(
  daemonOnline
    ? settings === null && quiet.unread !== null
      ? failureText(quiet.unread, t)
      : undefined
    : t("notices.daemonOffline"),
);
const reminders = $derived(
  settings === null ? [] : remindOptions(settings).map((value) => ({ value, label: remindLabel(value) })),
);
const sounds = $derived(noticeSounds.map((value) => ({ value, label: t(`notices.sound.${value}`) })));

function remindLabel(remind: string): string {
  const seconds = durationSeconds(remind);
  if (seconds === 0) {
    return t("notices.remind.never");
  }
  const duration =
    seconds % 60 === 0 && seconds < 3600
      ? elapsedText(elapsedSince(0, seconds * 1000), t)
      : formatDuration(seconds, language, t);
  return t("notices.remind.after", { duration });
}

function refusalOf(kind: QuietChange["kind"]): string | undefined {
  return quiet.refusal?.kind === kind ? failureText(quiet.refusal.failure, t) : undefined;
}

function chooseSound(value: string) {
  const chosen = noticeSounds.find((candidate) => candidate === value);
  if (chosen !== undefined) {
    onsound(chosen);
  }
}
</script>

{#snippet awayControl()}
  <Switch checked={onlyWhenAway} label={t("notifications.away.title")} onchange={onaway} />
{/snippet}

{#snippet remindControl()}
  <Select
    framed
    width="var(--size-120)"
    label={t("notices.remind.title")}
    groups={[{ label: null, options: reminders }]}
    disabled={frozen}
    bind:value={() => settings?.remind ?? "", (remind) => void quiet.change({ kind: "remind", remind }, language)}
  />
{/snippet}

{#snippet quietControl()}
  <Switch
    checked={settings !== null && settings.window !== null}
    label={t("notifications.quiet.title")}
    disabled={frozen}
    onchange={(on) => void quiet.enable(on, language)}
  />
{/snippet}

{#snippet soundControl()}
  <IconButton glyph={Volume2} size="sm" glyphSize={14} label={t("notices.sound.listen")} disabled={sound === "none"} onclick={onlisten} />
  <Select
    framed
    width="var(--size-96)"
    leading="body"
    label={t("notices.sound.title")}
    groups={[{ label: null, options: sounds }]}
    bind:value={() => sound, chooseSound}
  />
{/snippet}

<Card bare fid="notice-settings">
  <SettingRow title={t("notifications.away.title")} description={t("notifications.away.hint")} control={awayControl} />
  <SettingRow divided title={t("notices.remind.title")} description={t("notices.remind.hint")} problem={refusalOf("remind") ?? unread} control={remindControl} />
  <SettingRow divided title={t("notifications.quiet.title")} description={t("notifications.quiet.hint", { ...quiet.window })} problem={refusalOf("window") ?? unread} control={quietControl} />
  <SettingRow divided title={t("notices.sound.title")} description={t("notices.sound.hint")} control={soundControl} />
</Card>
