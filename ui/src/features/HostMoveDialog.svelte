<script lang="ts">
import { untrack } from "svelte";
import type { Failure } from "../daemon";
import { useLocale } from "../i18n/context";
import { ArrowRightLeft, Button, DashedNote, Dialog, Field, Notice, Select, Spacer, Stack, Text } from "../lib/ui";
import { loadSessionRows } from "../model/creation";
import { daemonResource } from "../model/daemonResource.svelte";
import { failureDetail, failureLead } from "../model/failure";
import { hostValueOf, loadMoveForecast, type MoveForecast, moveFacts, sessionMoveCall, sessionsMovableTo } from "../model/hostMove";
import type { HostRow } from "../model/hosts";
import { isSessionBusy, runSessionAction } from "../model/sessionAction";
import { skippedNoticeOf } from "../model/sessions";
import { vendorNames } from "../model/vendors";
import { callFailure } from "../verbs/call";
import DaemonSection from "./DaemonSection.svelte";
import MoveFactRows from "./MoveFactRows.svelte";

interface Props {
  host: HostRow;
  online: boolean;
  onmoved: () => Promise<void>;
  onclose: () => void;
}

let { host, online, onmoved, onclose }: Props = $props();

const { language, t } = useLocale();
const vendorName = vendorNames();
const sessions = daemonResource(() => loadSessionRows(language), { online: () => online });
let picked = $state("");
let forecast = $state<MoveForecast | null>(null);
let failure = $state<Failure | null>(null);
let checks = 0;
const destination = $derived(hostValueOf(host));
const movable = $derived(sessionsMovableTo(sessions.value?.sessions ?? [], destination));
const session = $derived(movable.find(({ name }) => name === picked) ?? movable[0]);
const moving = $derived(session !== undefined && isSessionBusy(session.name));
const skipped = $derived(skippedNoticeOf(sessions.value?.skipped ?? 0));
const facts = $derived(
  forecast === null || session === undefined
    ? []
    : moveFacts(forecast, { host, project: session.project }, vendorName, language, t),
);

$effect(() => {
  const name = session?.name;
  if (name !== undefined) {
    untrack(() => void check(name));
  }
});

async function check(name: string) {
  const asked = ++checks;
  forecast = null;
  failure = null;
  const reading = await loadMoveForecast(name, destination, language);
  if (asked !== checks) {
    return;
  }
  if (reading.ok) {
    forecast = reading.value;
  } else {
    failure = reading.failure;
  }
}

async function move(name: string) {
  const call = sessionMoveCall(name, destination, forecast?.afterTurn);
  const outcome = await runSessionAction(name, () => callFailure(call, language));
  if (outcome.status === "busy") {
    return;
  }
  failure = outcome.failure;
  if (outcome.failure === null) {
    await onmoved();
  }
}
</script>

<Dialog compact title={t("hosts.moveHere.title", { name: host.name })} closeLabel={t("hosts.dialog.close")} {onclose}>
  <DaemonSection resource={sessions} loadingKey="hosts.moveHere.loading" offlineKey="hosts.offline" lineSize="sm">
    {#snippet content()}
      {#if skipped !== null}
        <Notice lead={t(skipped.key, skipped.params)} />
      {/if}
      {#if session === undefined}
        <DashedNote>{t("hosts.moveHere.none")}</DashedNote>
      {:else}
        <Field variant="form" term={t("hosts.moveHere.session")}>
          <Select framed width="100%" label={t("hosts.moveHere.session")} disabled={moving} groups={[{ label: null, options: movable.map(({ name }) => ({ value: name, label: name })) }]} bind:value={() => session.name, (name) => { picked = name; }} />
        </Field>
        <Stack minHeight="var(--space-120)">
          {#if failure !== null}
            <Notice lead={failureLead(failure, t)} detail={failureDetail(failure, t)} />
          {:else if forecast === null}
            <Text as="p" size="sm" tone="di" role="status">{t("move.checking", { host: host.name })}</Text>
          {:else}
            <MoveFactRows {facts} />
          {/if}
        </Stack>
      {/if}
    {/snippet}
  </DaemonSection>
  {#snippet footer()}
    <Text size="xs" tone="di">{forecast?.pendingApproval ? t("move.approval") : ""}</Text>
    <Spacer />
    <Button variant="primary" size="sm" icon={ArrowRightLeft} iconSize={13} disabled={!online || moving || session === undefined || forecast?.possible !== true} onclick={() => { if (session !== undefined) { void move(session.name); } }}>{t("move.confirm")}</Button>
  {/snippet}
</Dialog>
