<script lang="ts">
import { useLocale } from "../i18n/context";
import { Stack } from "../lib/ui";
import { loadBankAvatars } from "../model/avatarBank";
import { daemonResource } from "../model/daemonResource.svelte";
import AvatarChoices from "./AvatarChoices.svelte";
import DaemonSection from "./DaemonSection.svelte";

interface Props {
  families: readonly string[];
  avatar: string;
  online: boolean;
  onpick: (avatar: string) => void;
}

let { families, avatar, online, onpick }: Props = $props();

const { language } = useLocale();
const stored = daemonResource(() => loadBankAvatars(families, language), {
  online: () => online,
  key: () => families.join(" "),
});
</script>

<DaemonSection resource={stored} loadingKey="agents.image.bankLoading" emptyKey="agents.image.bankEmpty" isEmpty={(avatars) => avatars.length === 0} lineSize="sm">
  {#snippet content(avatars)}
    <Stack direction="row" gapCss="var(--space-12)" wrap>
      <AvatarChoices {avatars} chosen={avatar} altKey="agents.image.banked" {onpick} />
    </Stack>
  {/snippet}
</DaemonSection>
