<script lang="ts">
import { useLocale } from "../i18n/context";
import { Card, Column, Text } from "../lib/ui";
import { isTurnRunning, type Transcript } from "../model/events";
import type { Salon } from "../model/salon.svelte";
import type { Session } from "../model/sessions";
import { groupTranscript } from "../model/transcript";
import type { Workspace } from "../model/workspace.svelte";
import AgentTurn from "./AgentTurn.svelte";
import UserTurn from "./UserTurn.svelte";

type SalonAgent = Pick<Session, "name" | "agent" | "account" | "task" | "status">;

interface Props {
  salon: Salon;
  workspace: Workspace;
  agents: SalonAgent[];
}

let { salon, workspace, agents }: Props = $props();
const { t } = useLocale();
const active = $derived(agents.filter((agent) => salon.isWorking(agent.name)).length);

function linkNoticeOf(name: string): string | null {
  const link = salon.links[name];
  if (link === "reconnecting") {
    return t("salon.reconnecting");
  }
  if (link === "lost") {
    return t("salon.lost");
  }
  return null;
}

function liveOf(transcript: Transcript): string | null {
  if (!isTurnRunning(transcript)) {
    return null;
  }
  return transcript.activity === "" ? t("conversation.working") : transcript.activity;
}
</script>

<Column>
  <Text size="xs" tone="di" numeric>{t("salon.active", { count: active })}</Text>
  {#each agents as agent (agent.name)}
    {@const transcript = salon.transcripts[agent.name]}
    {@const model = workspace.infoOf(agent.name)}
    <Card label={agent.task === "" ? agent.name : agent.task}>
      <Text size="xs" tone="di">{agent.name}</Text>
      {#if linkNoticeOf(agent.name)}
        <Text size="xs" tone="warn">{linkNoticeOf(agent.name)}</Text>
      {/if}
      {#if transcript}
        {#each groupTranscript(transcript.entries) as block (block.key)}
          {#if block.kind === "user"}
            <UserTurn text={block.entry.text} />
          {:else}
            <AgentTurn
              agent={agent.agent}
              account={agent.account}
              model={model?.model ?? ""}
              effort={model?.effort ?? ""}
              items={block.items}
              live={liveOf(transcript)}
              daemonNow={workspace.daemonNow}
            />
          {/if}
        {/each}
      {/if}
    </Card>
  {/each}
</Column>
