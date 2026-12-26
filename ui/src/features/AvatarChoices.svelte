<script lang="ts">
import type { MessageKey } from "../i18n";
import { useLocale } from "../i18n/context";
import { ChoiceImage } from "../lib/ui";
import { avatarImages } from "../model/avatarImages.svelte";
import { pixelGridOf } from "../model/avatarSource";

interface Props {
  avatars: readonly string[];
  chosen: string;
  altKey: MessageKey;
  onpick: (avatar: string) => void;
}

let { avatars, chosen, altKey, onpick }: Props = $props();

const { t } = useLocale();
const images = avatarImages();

$effect(() => {
  for (const avatar of avatars) {
    images?.want(avatar, null);
  }
});
</script>

{#each avatars as avatar, index (avatar)}
  {@const image = images?.imageOf(avatar, null) ?? null}
  {#if image !== null}
    <ChoiceImage
      {image}
      crisp={pixelGridOf(image) !== null}
      alt={t(altKey, { number: index + 1 })}
      number={index + 1}
      chosen={avatar === chosen}
      onpick={() => onpick(avatar)}
    />
  {/if}
{/each}
