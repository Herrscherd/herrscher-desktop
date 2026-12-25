<script lang="ts">
import type { Snippet } from "svelte";
import type { Failure } from "../daemon";
import { useLocale } from "../i18n/context";
import { Button, Notice, Picker, Spacer, Stack } from "../lib/ui";
import { failureDetail, failureLead } from "../model/failure";
import { type HostRow, sessionMoveCall } from "../model/hosts";
import { isSessionBusy, runSessionAction } from "../model/sessionAction";
import type { Session } from "../model/sessions";
import { callFailure } from "../verbs/call";
import HostOptions from "./HostOptions.svelte";

interface Props {
  session: Session;
  hosts: HostRow[];
  disabled?: boolean;
  align?: "start" | "end";
  children: Snippet;
}

let { session, hosts, disabled = false, align = "start", children }: Props = $props();

const { language, t } = useLocale();
let open = $state(false);
let draft = $state("");
let failure = $state<Failure | null>(null);
const busy = $derived(isSessionBusy(session.name));

$effect(() => {
  void session.name;
  open = false;
});

function start() {
  draft = session.host;
  failure = null;
}

async function confirm(close: () => void) {
  const target = session.name;
  const outcome = await runSessionAction(target, () => callFailure(sessionMoveCall(target, draft), language));
  if (outcome.status === "busy" || target !== session.name) {
    return;
  }
  failure = outcome.failure;
  if (outcome.failure === null) {
    close();
  }
}
</script>

<Picker
  variant="ghost"
  label={t("newSession.host")}
  triggerLabel={t("panel.changeHostOf", { host: session.host === "" ? t("composer.hostLocal") : session.host })}
  bind:open
  width={300}
  chevron={false}
  triggerGap={4}
  {align}
  {disabled}
  onopen={start}
>
  {#snippet content()}
    {@render children()}
  {/snippet}
  {#snippet panel({ close })}
    <HostOptions value={draft} {hosts} onchoose={(host) => (draft = host)} />
    <Stack direction="row" gap={2} align="center" paddingCss="var(--space-6) var(--space-4) var(--space-4)">
      <Spacer />
      <Button variant="ghost" size="sm" disabled={busy} onclick={close}>{t("panel.cancelAction")}</Button>
      <Button variant="accent" size="sm" disabled={busy || draft === session.host} onclick={() => void confirm(close)}>
        {t("panel.hostConfirm")}
      </Button>
    </Stack>
    {#if failure !== null}
      <Notice lead={failureLead(failure, t)} detail={failureDetail(failure, t)} />
    {/if}
  {/snippet}
</Picker>
