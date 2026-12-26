<script lang="ts">
import { untrack } from "svelte";
import AgentImageCard from "../src/features/AgentImageCard.svelte";
import type { Language } from "../src/i18n";
import { provideLocale } from "../src/i18n/context";
import { valuesOf } from "../src/model/agentFields";
import { bareStudio } from "../src/model/agentStudio";
import { agentProfile } from "./agents";

interface Props {
  language: Language;
  online: boolean;
}

const { language, online }: Props = $props();

provideLocale(untrack(() => language));
const profile = agentProfile({ name: "rin", avatar: "/images/rin.png" });
</script>

<AgentImageCard
  name={profile.name}
  savedAvatar={profile.avatar}
  values={valuesOf(profile)}
  agents={[]}
  studio={{ ...bareStudio, announced: new Set(["store"]) }}
  {online}
  onchange={() => undefined}
/>
