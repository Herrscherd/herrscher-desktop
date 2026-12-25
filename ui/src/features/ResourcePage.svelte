<script lang="ts" generics="V">
import type { Snippet } from "svelte";
import type { MessageKey } from "../i18n";
import { useLocale } from "../i18n/context";
import { Notice } from "../lib/ui";
import type { DaemonResource } from "../model/daemonResource.svelte";
import { failureDetail, failureLead } from "../model/failure";
import type { SettingsWrite } from "../model/settingsWrite.svelte";
import { clockOfDay } from "../model/time";
import DaemonSection from "./DaemonSection.svelte";
import SettingsPage from "./SettingsPage.svelte";
import SettingsReload from "./SettingsReload.svelte";

interface Props {
  title: string;
  description: string;
  resource: DaemonResource<V>;
  write?: SettingsWrite | undefined;
  emptyKey?: MessageKey;
  isEmpty?: (value: V) => boolean;
  actions?: Snippet | undefined;
  before?: Snippet | undefined;
  after?: Snippet | undefined;
  content: Snippet<[V]>;
}

let {
  title,
  description,
  resource,
  write,
  emptyKey,
  isEmpty,
  actions: extraActions,
  before,
  after,
  content,
}: Props = $props();

const { language, t } = useLocale();
const writeFailure = $derived(write?.failure ?? null);
const readAt = $derived(
  resource.readAt === null ? null : t("health.lastRead", { time: clockOfDay(resource.readAt, language) }),
);
</script>

<SettingsPage {title} {description}>
  {#snippet actions()}
    <SettingsReload {readAt} disabled={resource.pending || !resource.online} onreload={() => void resource.reload()} />
    {@render extraActions?.()}
  {/snippet}
  {@render before?.()}
  {#if writeFailure !== null}
    <Notice lead={failureLead(writeFailure, t)} detail={failureDetail(writeFailure, t)} />
  {/if}
  <DaemonSection
    {resource}
    loadingKey="daemon.checking"
    offlineKey="daemon.offline"
    staleKey="daemon.stale"
    {emptyKey}
    {isEmpty}
    emptyReplacesContent
    {content}
  />
  {@render after?.()}
</SettingsPage>
