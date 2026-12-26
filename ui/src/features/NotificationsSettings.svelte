<script lang="ts">
import { useLocale } from "../i18n/context";
import { BellRing, Button, Stack, Text } from "../lib/ui";
import { daemonResource } from "../model/daemonResource.svelte";
import { failureText } from "../model/failure";
import type { HealthSource } from "../model/health.svelte";
import { loadNoticeRouting, noticeRouteCall, unknownRouting } from "../model/noticeRoutes";
import type { NoticeEvent } from "../model/notifications";
import type { Registry } from "../model/registry.svelte";
import { SettingsWrite } from "../model/settingsWrite.svelte";
import { pluginAct } from "../verbs/call";
import NoticePreviewCard from "./NoticePreviewCard.svelte";
import NoticeRoutesCard from "./NoticeRoutesCard.svelte";
import NoticeSettingsCard from "./NoticeSettingsCard.svelte";
import SettingsPage from "./SettingsPage.svelte";
import SettingsSection from "./SettingsSection.svelte";
import type { NoticeControls } from "./settingsPageProps";

interface Props {
  registry: Registry;
  health: HealthSource;
  daemonOnline: boolean;
  notices: NoticeControls;
}

let { registry, health, daemonOnline, notices }: Props = $props();

const { language, t } = useLocale();
const loaded = daemonResource(() => loadNoticeRouting(language), { online: () => daemonOnline });
const write = new SettingsWrite(() => loaded.reload());
let unwritable = $state(false);
const routing = $derived(loaded.value ?? unknownRouting);
const problem = $derived.by(() => {
  if (!daemonOnline) {
    return t("notices.daemonOffline");
  }
  if (unwritable) {
    return t("notices.unwritable.route");
  }
  const failure = write.failure ?? loaded.failure;
  return failure === null ? null : failureText(failure, t);
});

$effect(() => {
  if (daemonOnline) {
    void notices.quiet.refresh(language);
  }
});

function route(event: NoticeEvent, surface: string, on: boolean) {
  unwritable = !routing.writable;
  if (!unwritable) {
    void write.run(event, () => pluginAct(noticeRouteCall(event, surface, on), language));
  }
}
</script>

<SettingsPage title={t("settings.nav.notifications")} description={t("notices.description")}>
  {#snippet actions()}
    <Button variant="outline" size="sm" icon={BellRing} iconSize={13} onclick={() => notices.sendTestNotice()}>{t("notices.test.send")}</Button>
  {/snippet}
  <SettingsSection title={t("notifications.byEvent")}>
    {#snippet actions()}
      <Text size="xs" tone="di">{t("notifications.byEventHint")}</Text>
    {/snippet}
    <Stack gapCss="var(--space-12)">
      <NoticeRoutesCard
        routes={routing.routes}
        gateways={health.gatewayChecks}
        muted={registry.mutedNotices}
        frozen={!daemonOnline || loaded.value === null || write.busy !== null}
        refusal={problem}
        onmute={(event, muted) => void registry.setNoticeMuted(event, muted)}
        onroute={route}
      />
      <Stack direction="row" wrap gapCss="var(--space-12)">
        <Stack grow basisCss="var(--size-320)">
          <NoticeSettingsCard
            quiet={notices.quiet}
            {daemonOnline}
            onlyWhenAway={registry.turnsOnlyWhenAway}
            sound={registry.noticeSound}
            onaway={(on) => void registry.setTurnsOnlyWhenAway(on)}
            onsound={(sound) => void registry.setNoticeSound(sound)}
            onlisten={() => notices.playSound()}
          />
        </Stack>
        <Stack basisCss="var(--size-390)"><NoticePreviewCard /></Stack>
      </Stack>
    </Stack>
  </SettingsSection>
</SettingsPage>
