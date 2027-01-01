<script lang="ts">
import { type Failure, outcomeFailure } from "../daemon";
import { useLocale } from "../i18n/context";
import { Button, Dialog, Field, Notice, Preformatted, Spacer, Text, TextField } from "../lib/ui";
import { failureDetail, failureLead } from "../model/failure";
import type { HostCandidate } from "../model/hostDiscovery";
import { draftFingerprint, type HostDraft, hostAddCall, hostDraftReady } from "../model/hosts";
import { sendCall, type VerbCall } from "../verbs/call";
import { replyText } from "../verbs/reply";
import HostCandidates from "./HostCandidates.svelte";

interface Props {
  online: boolean;
  onadded: (answer: string | null) => Promise<void>;
  onclose: () => void;
}

let { online, onadded, onclose }: Props = $props();

const { language, t } = useLocale();
let draft = $state<HostDraft>({ name: "", ssh: "", workspace: "", projects: "" });
let presented = $state<{ text: string; draft: string } | null>(null);
let hostKey = $state("");
let failure = $state<Failure | null>(null);
let busy = $state(false);
const frozen = $derived(!online || busy);
const shownKey = $derived(presented?.draft === draftFingerprint(draft) ? presented.text : null);

async function send(call: VerbCall) {
  busy = true;
  const outcome = await sendCall(call, language);
  busy = false;
  failure = outcomeFailure(outcome);
  return { added: failure === null, answer: replyText(outcome) };
}

async function presentKey() {
  const asked = draftFingerprint(draft);
  hostKey = "";
  const { answer } = await send(hostAddCall(draft, null));
  presented = answer === null ? null : { text: answer, draft: asked };
}

async function register() {
  const { added, answer } = await send(hostAddCall(draft, hostKey));
  if (added) {
    await onadded(answer);
  }
}

function adopt(candidate: HostCandidate) {
  draft = { ...draft, name: candidate.name, ssh: candidate.sshTarget || candidate.address };
}
</script>

<Dialog compact title={t("hosts.add.title")} closeLabel={t("hosts.dialog.close")} {onclose}>
  <HostCandidates {online} onchoose={adopt} />
  <Field variant="form" term={t("hosts.add.name")}>
    <TextField label={t("hosts.add.name")} placeholder={t("hosts.add.namePlaceholder")} bind:value={draft.name} focusOnMount />
  </Field>
  <Field variant="form" term={t("hosts.add.ssh")}>
    <TextField label={t("hosts.add.ssh")} placeholder={t("hosts.add.sshPlaceholder")} bind:value={draft.ssh} />
  </Field>
  <Field variant="form" term={t("hosts.add.workspace")}>
    <TextField label={t("hosts.add.workspace")} placeholder={t("hosts.add.workspacePlaceholder")} bind:value={draft.workspace} />
  </Field>
  <Field variant="form" term={t("hosts.add.projects")}>
    <TextField label={t("hosts.add.projects")} placeholder={t("hosts.add.projectsPlaceholder")} bind:value={draft.projects} />
  </Field>
  <Text as="p" size="xs" tone="di">{t("hosts.add.intro")}</Text>
  {#if shownKey !== null}
    <Preformatted text={shownKey} />
    <Field variant="form" term={t("hosts.add.key")}>
      <TextField label={t("hosts.add.key")} placeholder={t("hosts.add.keyPlaceholder")} bind:value={hostKey} />
    </Field>
  {/if}
  {#if failure !== null}
    <Notice lead={failureLead(failure, t)} detail={failureDetail(failure, t)} />
  {/if}
  {#snippet footer()}
    <Spacer />
    {#if shownKey === null}
      <Button variant="primary" size="sm" disabled={frozen || !hostDraftReady(draft)} onclick={() => void presentKey()}>{t("hosts.add.check")}</Button>
    {:else}
      <Button variant="primary" size="sm" disabled={frozen || hostKey.trim() === ""} onclick={() => void register()}>{t("hosts.add.register")}</Button>
    {/if}
  {/snippet}
</Dialog>
