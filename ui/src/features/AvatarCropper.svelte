<script lang="ts">
import { useLocale } from "../i18n/context";
import { Button, Crop, CropFrame, Icon, Portrait, RotateCcw, Slider, Stack, Text, ZoomIn } from "../lib/ui";
import { type AvatarFrame, centred, circleIn, frameZoom, moved, turned, wholeFrame, zoomed } from "../model/avatarFrame";
import { avatarImages } from "../model/avatarImages.svelte";
import { pixelGridOf } from "../model/avatarSource";
import { formatPercent } from "../model/format";

interface Props {
  avatar: string;
  letter: string;
  color: string;
  frame: AvatarFrame | null;
  croppable: boolean;
  onframe: (frame: AvatarFrame) => void;
}

let { avatar, letter, color, frame, croppable, onframe }: Props = $props();

const cropSide = 176;
const { language, t } = useLocale();
const images = avatarImages();
const image = $derived(images?.imageOf(avatar, null) ?? null);
const shown = $derived(frame ?? wholeFrame);
const zoom = $derived(formatPercent(language, shown.zoom));

$effect(() => images?.want(avatar, null));
</script>

<Stack direction="column" gap={2} basisCss="var(--avatar-tile-size)">
  {#if image === null}
    <Stack direction="row" align="center" justify="center" height="var(--avatar-tile-size)" sunk rounded>
      <Portrait {letter} fill={color === "" ? undefined : color} size={152} />
    </Stack>
  {:else}
    <CropFrame
      {image}
      crisp={pixelGridOf(image) !== null}
      turn={shown.turn}
      circle={croppable ? circleIn(shown, cropSide) : null}
      label={t("agents.image.move")}
      onmove={(x, y) => onframe(moved(shown, x, y))}
    />
    {#if croppable}
      <Stack direction="row" align="center" gap={2}>
        <Icon glyph={ZoomIn} size={13} tone="di" />
        <Slider
          label={t("agents.image.zoom")}
          value={shown.zoom}
          min={frameZoom.min}
          max={frameZoom.max}
          step={frameZoom.step}
          valueText={zoom}
          oninput={(next) => onframe(zoomed(shown, next))}
        />
        <Stack direction="row" justify="end" basisCss="var(--size-40)">
          <Text size="xs" tone="di" numeric wrap="nowrap">{zoom}</Text>
        </Stack>
      </Stack>
      <Stack direction="row" gap={1}>
        <Button variant="ghost" size="sm" loose onclick={() => onframe(turned(shown))}>
          <Icon glyph={RotateCcw} size={13} />
          {t("agents.image.turn")}
        </Button>
        <Button variant="ghost" size="sm" loose onclick={() => onframe(centred(shown))}>
          <Icon glyph={Crop} size={13} />
          {t("agents.image.centre")}
        </Button>
      </Stack>
    {/if}
  {/if}
</Stack>
