<script lang="ts">
import { type Failure, followFileDrags } from "../daemon";
import { useLocale } from "../i18n/context";
import {
  Card,
  DropZone,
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
  avatarGenerateCall,
  avatarStoreCall,
  avatarTriesCall,
  parseStoredAvatar,
  parseTries,
} from "../model/agentStudio";
import { type AgentOption, agentGlyph } from "../model/agents";
import { avatarImages } from "../model/avatarImages.svelte";
import { avatarIsImage, bankImageOf, pixelGridOf } from "../model/avatarSource";
import { whileBusy } from "../model/busy";
import { daemonResource } from "../model/daemonResource.svelte";
import { pluginRead } from "../verbs/call";
import AvatarBank from "./AvatarBank.svelte";
import AvatarCropper from "./AvatarCropper.svelte";
import AvatarGenerator from "./AvatarGenerator.svelte";
import AvatarInitial from "./AvatarInitial.svelte";
import AvatarRenders from "./AvatarRenders.svelte";
import AvatarUpload from "./AvatarUpload.svelte";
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
let busy = $state(false);
let dragging = $state(false);
let failure = $state<Failure | null>(null);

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
  const made = await whileBusy(
    (next) => (busy = next),
    () => pluginRead(avatarGenerateCall(name, prompt, from), language, parseTries),
  );
  failure = made.ok ? null : made.failure;
  if (made.ok) {
    await tries.reload();
  }
  return made.ok;
}

async function store(file: string) {
  const stored = await whileBusy(
    (next) => (busy = next),
    () => pluginRead(avatarStoreCall(name, file), language, parseStoredAvatar),
  );
  failure = stored.ok ? null : stored.failure;
  if (stored.ok) {
    choose(stored.value);
  }
}

$effect(() => {
  if (!stores) {
    return;
  }
  return followFileDrags((drag) => {
    dragging = drag.kind === "over";
    const file = drag.kind === "dropped" ? drag.paths[0] : undefined;
    if (file !== undefined) {
      void store(file);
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
      {#if source === "generate"}
        <AvatarGenerator made={tries.value} {agents} avatar={values.avatar} {busy} onpick={choose} ongenerate={generate} />
      {:else if source === "bank"}
        <AvatarBank families={studio.banks} avatar={values.avatar} {online} onpick={choose} />
      {:else if source === "upload"}
        <AvatarUpload {busy} onstore={(file) => void store(file)} />
      {:else}
        <AvatarInitial avatar={values.avatar} onpick={choose} />
      {/if}
      <FailureNotice failure={failure ?? tries.failure} />
      {#if stores}
        <DropZone glyph={ImagePlus} label={t("agents.image.drop")} aside={t("agents.image.dropSquare")} over={dragging} />
      {/if}
    </Stack>
  </Stack>
  <AvatarRenders {values} {pixelGrid} />
</Card>
