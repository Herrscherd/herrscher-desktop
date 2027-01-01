<script lang="ts">
import type { Failure } from "../daemon";
import { useLocale } from "../i18n/context";
import { Button, Notice, Text } from "../lib/ui";
import { loadAccessJournal, loadApprovalRequests, loadPrivacySettings, loadSharedItems } from "../model/creation";
import { daemonResource, readingOfListing } from "../model/daemonResource.svelte";
import { failureText } from "../model/failure";
import { oldestRead, staleKey } from "../model/privacy";
import { type PrivacyChange, privacySetCall, type SharedItem } from "../model/privacySettings";
import { settingsRoute } from "../model/registry";
import { SettingsWrite } from "../model/settingsWrite.svelte";
import { clockOfDay } from "../model/time";
import { callFailure } from "../verbs/call";
import DaemonSection from "./DaemonSection.svelte";
import PrivacyDefaults from "./PrivacyDefaults.svelte";
import PrivacyFigures from "./PrivacyFigures.svelte";
import PrivacyJournal from "./PrivacyJournal.svelte";
import PrivacyRequests from "./PrivacyRequests.svelte";
import PrivacyShares from "./PrivacyShares.svelte";
import SettingsPage from "./SettingsPage.svelte";
import SettingsReload from "./SettingsReload.svelte";
import SettingsSection from "./SettingsSection.svelte";
import type { SettingsPageProps } from "./settingsPageProps";

interface Props {
  registry: SettingsPageProps["registry"];
  daemonOnline: boolean;
}

let { registry, daemonOnline }: Props = $props();

const { language, t } = useLocale();
const online = { online: () => daemonOnline };
const settings = daemonResource(() => loadPrivacySettings(language), online);
const shares = daemonResource(() => loadSharedItems(language), online);
const journal = daemonResource(() => loadAccessJournal(language), online);
const requests = daemonResource(() => loadApprovalRequests(language).then(readingOfListing), online);

async function reloadAll() {
  await Promise.all([settings.reload(), shares.reload(), journal.reload(), requests.reload()]);
}

const write = new SettingsWrite(reloadAll);
let refused = $state<{ field: PrivacyChange["field"]; text: string } | null>(null);
let removeFailure = $state<{ id: string; failure: Failure } | null>(null);

const pageReadAt = $derived(oldestRead([settings.readAt, shares.readAt, journal.readAt]));
const stale = $derived(staleKey(daemonOnline, pageReadAt !== null));

function problemOf(field: PrivacyChange["field"]): string | undefined {
  return refused?.field === field ? refused.text : undefined;
}

async function change(next: PrivacyChange) {
  refused = null;
  const saved = await write.run(next.field, () => callFailure(privacySetCall(next), language));
  if (!saved && write.failure !== null) {
    refused = { field: next.field, text: failureText(write.failure, t) };
  }
}

async function removeShare(item: SharedItem) {
  removeFailure = null;
  const removed = await write.run(item.id, () => callFailure(item.remove, language));
  if (!removed && write.failure !== null) {
    removeFailure = { id: item.id, failure: write.failure };
  }
}

function openRoute(section: string) {
  registry.open(settingsRoute(section));
}
</script>

<SettingsPage title={t("privacy.title")} description={t("privacy.intro")}>
  {#snippet actions()}
    <SettingsReload
      readAt={pageReadAt === null ? null : t("privacy.lastRead", { time: clockOfDay(pageReadAt, language) })}
      disabled={!daemonOnline}
      onreload={reloadAll}
    />
  {/snippet}
  {#if stale !== null}
    <Notice lead={t(stale)} />
  {/if}
  <PrivacyFigures settings={settings.value} shares={shares.value} />

  <SettingsSection title={t("privacy.defaults.title")}>
    <DaemonSection resource={settings} loadingKey="privacy.loading" offlineKey="privacy.offline">
      {#snippet content()}
        <PrivacyDefaults settings={settings.value} frozen={!daemonOnline} {problemOf} onchange={change} />
      {/snippet}
    </DaemonSection>
  </SettingsSection>

  <SettingsSection title={t("privacy.shares.title")} description={t("privacy.shares.intro")}>
    <DaemonSection resource={shares} loadingKey="privacy.loading" offlineKey="privacy.offline">
      {#snippet content()}
        <PrivacyShares
          items={shares.value}
          removing={write.busy}
          removeFailure={removeFailure}
          disabled={!daemonOnline}
          onremove={removeShare}
        />
      {/snippet}
    </DaemonSection>
  </SettingsSection>

  <SettingsSection title={t("privacy.journal.title")} description={t("privacy.journal.intro")}>
    <DaemonSection resource={journal} loadingKey="privacy.loading" offlineKey="privacy.offline">
      {#snippet content()}
        <PrivacyJournal events={journal.value?.events ?? null} denied={journal.value?.denied ?? 0} unreadable={journal.value?.unreadable ?? 0} />
      {/snippet}
    </DaemonSection>
  </SettingsSection>

  <PrivacyRequests requests={requests.value ?? []} />

  <Text size="sm" tone="di">
    {t("privacy.footer.lead")}
    <Button variant="ghost" size="sm" label={t("settings.nav.approvals")} onclick={() => openRoute("approvals")}>{t("settings.nav.approvals")}</Button>
    {t("privacy.footer.middle")}
    <Button variant="ghost" size="sm" label={t("settings.nav.connections")} onclick={() => openRoute("connections")}>{t("settings.nav.connections")}</Button>
    {t("privacy.footer.end")}
  </Text>
</SettingsPage>
