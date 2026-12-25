<script lang="ts">
import { followFileDrags } from "../daemon";
import { useLocale } from "../i18n/context";
import {
  Button,
  Card,
  DropZone,
  FolderOpen,
  Icon,
  ImageGlyph,
  ImagePlus,
  InitialGlyph,
  Segmented,
  Spacer,
  Stack,
  Text,
  Upload,
  WandSparkles,
} from "../lib/ui";
import type { AgentValues } from "../model/agentFields";
import {
  type AgentStudio,
  avatarTriesCall,
  parseTries,
} from "../model/agentStudio";
import { type AgentOption, agentGlyph } from "../model/agents";
import { avatarImages } from "../model/avatarImages.svelte";
import { avatarIsImage, bankImageOf, pixelGridOf } from "../model/avatarSource";
import { AvatarWork } from "../model/avatarWork.svelte";
import { daemonResource } from "../model/daemonResource.svelte";
import { pluginRead } from "../verbs/call";
import AvatarBank from "./AvatarBank.svelte";
import AvatarCropper from "./AvatarCropper.svelte";
import AvatarGenerator from "./AvatarGenerator.svelte";
import AvatarInitial from "./AvatarInitial.svelte";
import AvatarRenders from "./AvatarRenders.svelte";
import AvatarVersions from "./AvatarVersions.svelte";
import FailureNotice from "./FailureNotice.svelte";

type Source = "upload" | "generate" | "bank" | "initial";

interface Props {
  name: string;
  savedAvatar: string;
  values: AgentValues;
  agents: readonly AgentOption[];
  studio: AgentStudio;
  online: boolean;
  onchange: (changes: Partial<AgentValues>) => void;
}

let { name, savedAvatar, values, agents, studio, online, onchange }: Props = $props();

const { language, t } = useLocale();
const images = avatarImages();
let picked = $state<Source | null>(null);
let dragging = $state(false);

const work = new AvatarWork(language, () => {
  const change = onchange;
  return { name, fill: (avatar) => change({ avatar, avatarFrame: null }) };
});
const stores = $derived(studio.announced.has("store"));
const generates = $derived(studio.announced.has("generate"));
const tries = daemonResource(() => pluginRead(avatarTriesCall(name), language, parseTries), {
  online: () => online && studio.announced.has("tries"),
  key: () => name,
});
const image = $derived(images?.imageOf(values.avatar, null) ?? null);
const pixelGrid = $derived(image === null ? null : pixelGridOf(image));
const sources = $derived([
  ...(stores ? [{ value: "upload" as const, label: t("agents.image.upload"), glyph: Upload }] : []),
  ...(generates ? [{ value: "generate" as const, label: t("agents.image.generate"), glyph: WandSparkles }] : []),
  ...(studio.banks.length > 0 ? [{ value: "bank" as const, label: t("agents.image.bank"), glyph: ImageGlyph }] : []),
  { value: "initial" as const, label: t("agents.image.initial"), glyph: InitialGlyph },
]);
const source = $derived(picked ?? sourceOf(values.avatar));
const kind = $derived(
  pixelGrid !== null
    ? t("agents.image.pixelArt", { size: pixelGrid })
    : t(image === null ? "agents.image.letterShown" : "agents.image.round"),
);

function sourceOf(avatar: string): Source {
  if (generates && tries.value?.tries.includes(avatar)) {
    return "generate";
  }
  if (studio.banks.length > 0 && bankImageOf(avatar) !== null) {
    return "bank";
  }
  return stores && avatarIsImage(avatar) ? "upload" : "initial";
}

function choose(avatar: string) {
  onchange({ avatar, avatarFrame: null });
}

async function generate(prompt: string, from: string | null): Promise<boolean> {
  const made = await work.generate(prompt, from);
  if (made) {
    await tries.reload();
  }
  return made;
}

$effect(() => {
  if (!stores) {
    return;
  }
  return followFileDrags((drag) => {
    dragging = drag.kind === "over";
    const file = drag.kind === "dropped" ? drag.paths[0] : undefined;
    if (file !== undefined) {
      void work.store(file);
    }
  });
});
</script>

<Card bare clip wrapHead>
  {#snippet header()}
    <Icon glyph={ImageGlyph} size={14} tone="mu" />
    {t("agents.field.avatar")}
    <Text size="md" weight={400} tone="di">{kind}</Text>
    <Spacer />
    {#if studio.announced.has("versions")}
      <AvatarVersions {name} color={values.color} {savedAvatar} {online} onpick={choose} />
    {/if}
  {/snippet}
  <Stack direction="row" gapCss="var(--space-18)" paddingCss="var(--space-14)" align="start" wrap>
    <AvatarCropper
      avatar={values.avatar}
      letter={agentGlyph(values.name, values.avatar)}
      color={values.color}
      frame={values.avatarFrame}
      croppable={studio.announced.has("frame")}
      onframe={(avatarFrame) => onchange({ avatarFrame })}
    />
    <Stack direction="column" gapCss="var(--space-10)" basisCss="var(--avatar-source-width)" grow>
      {#if sources.length > 1}
        <Stack direction="row">
          <Segmented label={t("agents.image.source")} options={sources} value={source} onselect={(next) => { picked = next; }} loose wrap />
        </Stack>
      {/if}
      {#if source === "upload"}
        <Stack direction="row">
          <Button variant="secondary" size="sm" loose icon={FolderOpen} disabled={work.busy || !online} onclick={() => void work.choose()}>
            {t("agents.image.choose")}
          </Button>
        </Stack>
      {:else if source === "generate"}
        <AvatarGenerator made={tries.value} {agents} avatar={values.avatar} busy={work.busy} onpick={choose} ongenerate={generate} />
      {:else if source === "bank"}
        <AvatarBank families={studio.banks} avatar={values.avatar} {online} onpick={choose} />
      {:else if source === "initial"}
        <AvatarInitial avatar={values.avatar} onpick={choose} />
      {/if}
      <FailureNotice failure={work.failure ?? tries.failure} />
      {#if stores}
        <DropZone glyph={ImagePlus} label={t("agents.image.drop")} aside={t("agents.image.dropSquare")} over={dragging && !work.busy} />
      {/if}
    </Stack>
  </Stack>
  <AvatarRenders {values} {pixelGrid} />
</Card>
