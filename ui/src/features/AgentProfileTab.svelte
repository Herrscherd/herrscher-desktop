<script lang="ts">
import { useLocale } from "../i18n/context";
import { Stack, Text } from "../lib/ui";
import {
  agentEdits,
  changedParts,
  refusalMessage,
  saveAgentEdits,
  valueProblems,
  valuesOf,
} from "../model/agentFields";
import type { AgentProfile } from "../model/agentProfile";
import type { AgentStudio } from "../model/agentStudio";
import type { AgentOption } from "../model/agents";
import type { ProfileDraft } from "../model/profileDraft.svelte";
import AgentIdentityCard from "./AgentIdentityCard.svelte";
import AgentImageCard from "./AgentImageCard.svelte";
import SaveBar from "./SaveBar.svelte";

interface Props {
  profile: AgentProfile;
  agents: readonly AgentOption[];
  organisations: readonly string[];
  studio: AgentStudio;
  online: boolean;
  draft: ProfileDraft;
  onsaved: (name: string) => void;
}

let { profile, agents, organisations, studio, online, draft, onsaved }: Props = $props();

const { language, t } = useLocale();
let saving = $state(false);
let refusal = $state<string | null>(null);

const values = $derived(draft.valuesOr(valuesOf(profile)));
const edits = $derived(agentEdits(profile, values));
const parts = $derived(changedParts(edits));
const otherNames = $derived(agents.map((agent) => agent.name).filter((name) => name !== profile.name));
const firstProblem = $derived(valueProblems(values, otherNames)[0] ?? null);
const summary = $derived(
  t(parts.length === 1 ? "agents.profile.changes.one" : "agents.profile.changes.many", {
    count: parts.length,
    fields: parts.map((part) => t(part)).join(", "),
  }),
);
const change = (changes: Parameters<ProfileDraft["change"]>[0]) => draft.change(changes);

function cancel() {
  draft.clear();
  refusal = null;
}

async function save() {
  saving = true;
  refusal = null;
  const outcome = await saveAgentEdits(profile.name, edits, language);
  saving = false;
  if (outcome.ok) {
    const rename = edits.find((edit) => edit.kind === "rename");
    draft.clear();
    onsaved(rename?.to ?? profile.name);
    return;
  }
  refusal = refusalMessage(outcome, t);
}
</script>

<Stack direction="column" grow>
  <Stack direction="column" gapCss="var(--space-14)" paddingCss="var(--space-16) var(--space-20) var(--space-14)" grow scrollY>
    <AgentImageCard name={profile.name} savedAvatar={profile.avatar} {values} {agents} {studio} {online} onchange={change} />
    <AgentIdentityCard name={profile.name} {values} {agents} {organisations} {studio} disabled={saving} onchange={change} />
  </Stack>
  <SaveBar dirty={edits.length > 0} {saving} blocked={firstProblem !== null} oncancel={cancel} onsave={save}>
    {#if refusal !== null}
      <Text size="sm" tone="err">{refusal}</Text>
    {:else if firstProblem !== null}
      <Text size="sm" tone="err">{t(firstProblem)}</Text>
    {:else if parts.length > 0}
      <Text size="sm" tone="mu">{summary}</Text>
    {/if}
  </SaveBar>
</Stack>
