<script lang="ts">
import type { Failure } from "../daemon";
import { useLocale } from "../i18n/context";
import { namedParts } from "../i18n/namedParts";
import { Button, Icon, Info, Stack, Text } from "../lib/ui";
import type { SoulHolder } from "../model/agentProfile";
import { type AgentStudio, relaunchCall } from "../model/agentStudio";
import { failureDetail, failureLead } from "../model/failure";
import { pluginAct } from "../verbs/call";
import NamedSentence from "./NamedSentence.svelte";

interface Props {
  name: string;
  sessions: readonly SoulHolder[];
  studio: AgentStudio;
  online: boolean;
  persist: () => Promise<boolean>;
  onrelaunched: () => void;
}

let { name, sessions, studio, online, persist, onrelaunched }: Props = $props();

const { language, t } = useLocale();
let relaunching = $state(false);
let refusedUnannounced = $state(false);
let failure = $state<Failure | null>(null);

const parts = $derived(
  namedParts(
    sessions.map((session) => session.title),
    language,
    (titles) =>
      t(sessions.length === 1 ? "agents.soul.held.one" : "agents.soul.held.many", { sessions: titles, name }),
  ),
);
const problem = $derived.by(() => {
  if (refusedUnannounced) {
    return t("agents.soul.relaunchUnavailable");
  }
  return failure === null ? null : `${failureLead(failure, t)} ${failureDetail(failure, t)}`;
});

async function relaunch() {
  refusedUnannounced = !studio.announced.has("relaunch");
  failure = null;
  if (refusedUnannounced) {
    return;
  }
  relaunching = true;
  if (await persist()) {
    for (const session of sessions) {
      failure = await pluginAct(relaunchCall(session.name), language);
      if (failure !== null) {
        break;
      }
    }
    onrelaunched();
  }
  relaunching = false;
}
</script>

{#if sessions.length > 0}
  <Stack direction="row" align="center" gap={2} minHeight="var(--size-44)" paddingCss="var(--space-8) var(--space-14)" wash="info-faint" ruled fid="agent-soul-sessions">
    <Icon glyph={Info} size={14} tone="info-soft" />
    <Stack direction="column" grow>
      <Text size="sm" tone="info-soft">
        <NamedSentence {parts}>
          {#snippet named(title)}<Text as="strong" size="sm" weight={500} tone="info-soft">{title}</Text>{/snippet}
        </NamedSentence>
      </Text>
      {#if problem !== null}
        <Text size="sm" tone="mu" role="alert">{problem}</Text>
      {/if}
    </Stack>
    <Button variant="ghostText" size="sm" loose disabled={relaunching || !online} onclick={() => void relaunch()}>
      {t(relaunching ? "agents.soul.relaunching" : "agents.soul.relaunch")}
    </Button>
  </Stack>
{/if}
