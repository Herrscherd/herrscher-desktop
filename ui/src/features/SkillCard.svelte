<script lang="ts">
import type { MessageKey } from "../i18n";
import { useLocale } from "../i18n/context";
import { LogoTile, MenuCard, Text } from "../lib/ui";
import { itemsOf, type Listing, type ListingState, listingState } from "../model/listing";
import type { SkillOption } from "../model/skills";
import StartCard from "./StartCard.svelte";

interface Props {
  listing: Listing<SkillOption> | null;
  onpick: (skill: SkillOption) => void;
}

let { listing, onpick }: Props = $props();

const { t } = useLocale();

const stateMessages: Record<Exclude<ListingState, "listed">, MessageKey> = {
  loading: "newSession.skillsLoading",
  unavailable: "newSession.skillsUnavailable",
  empty: "newSession.skillsNone",
};
const state = $derived(listingState(listing));
</script>

<MenuCard
  fid="skill-card"
  label={t("newSession.skillsHeading")}
  message={state === "listed" ? null : t(stateMessages[state])}
>
  {#each itemsOf(listing) as skill (skill.name)}
    <StartCard
      title={skill.label}
      detail={skill.description}
      end={skill.scope}
      mono
      onclick={() => onpick(skill)}
    >
      {#snippet mark()}<LogoTile size={22}><Text tone="agent-soft" mono fontSize="var(--fs-12)">/</Text></LogoTile>{/snippet}
    </StartCard>
  {/each}
</MenuCard>
