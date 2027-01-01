<script lang="ts">
import { Portrait, type PortraitSize } from "../lib/ui";
import { agentGlyph } from "../model/agents";
import type { AvatarFrame } from "../model/avatarFrame";
import { avatarImages } from "../model/avatarImages.svelte";
import { pixelGridOf } from "../model/avatarSource";

interface Props {
  name: string;
  color: string;
  avatar?: string;
  frame?: AvatarFrame | null;
  size?: PortraitSize;
  letterSize?: "medium" | "large" | undefined;
  title?: string | undefined;
}

let { name, color, avatar = "", frame = null, size = 26, letterSize = undefined, title = undefined }: Props = $props();

const images = avatarImages();
const image = $derived(images?.imageOf(avatar, frame) ?? null);

$effect(() => images?.want(avatar, frame));
</script>

<Portrait letter={agentGlyph(name, avatar)} fill={color === "" ? undefined : color} {image} crisp={image !== null && pixelGridOf(image) !== null} {size} {letterSize} {title} />
