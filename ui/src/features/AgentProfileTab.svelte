<script lang="ts">
import { Stack } from "../lib/ui";
import type { AgentValues } from "../model/agentFields";
import type { AgentProfile } from "../model/agentProfile";
import type { AgentStudio } from "../model/agentStudio";
import type { AgentOption } from "../model/agents";
import AgentIdentityCard from "./AgentIdentityCard.svelte";
import AgentImageCard from "./AgentImageCard.svelte";

interface Props {
  profile: AgentProfile;
  values: AgentValues;
  agents: readonly AgentOption[];
  organisations: readonly string[];
  studio: AgentStudio;
  online: boolean;
  disabled: boolean;
  onchange: (changes: Partial<AgentValues>) => void;
}

let { profile, values, agents, organisations, studio, online, disabled, onchange }: Props = $props();
</script>

<Stack direction="column" gapCss="var(--space-14)" paddingCss="var(--space-16) var(--space-20) var(--space-14)">
  <AgentImageCard name={profile.name} savedAvatar={profile.avatar} {values} {agents} {studio} {online} {onchange} />
  <AgentIdentityCard name={profile.name} {values} {agents} {organisations} {studio} {disabled} {onchange} />
</Stack>
