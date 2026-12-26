<script lang="ts">
import { useLocale } from "../i18n/context";
import { Bot, Button, Stack, Switch, Text, TextField, Thumbnail, Upload } from "../lib/ui";
import { type BotChanges, type BotProfile, type BotSettings, flag } from "../model/agentBot";
import { type AgentValues, refusalMessage } from "../model/agentFields";
import { pickAvatarFile } from "../model/avatarFile";
import AgentMonogram from "./AgentMonogram.svelte";
import BotCard from "./BotCard.svelte";
import BotField from "./BotField.svelte";
import BotNote from "./BotNote.svelte";

interface Props {
  profile: BotProfile;
  server: string;
  values: AgentValues;
  settings: BotSettings;
  onchange: (changes: BotChanges) => void;
}

let { profile, server, values, settings, onchange }: Props = $props();

const { t } = useLocale();
let problem = $state<string | null>(null);
const pickedBanner = $derived(settings.banner.split(/[\\/]/).at(-1) ?? "");

async function changeBanner() {
  const pick = await pickAvatarFile(t("agents.bots.bannerChoose"), t("agents.image.kinds"));
  problem = pick.ok ? null : refusalMessage(pick, t);
  if (pick.ok && pick.file !== null) {
    onchange({ banner: pick.file });
  }
}

const bannerSize = $derived(profile.banner === null ? t("agents.bots.bannerNone") : t("agents.bots.bannerSize", { width: profile.banner.width, height: profile.banner.height }));
</script>

<BotCard title={t("agents.bots.profile")} glyph={Bot}>
  {#snippet trail()}
    <Text size="caption" tone="di" weight={400} truncate>{server}</Text>
  {/snippet}
  <BotField first term={t("agents.bots.image")}>
    <AgentMonogram name={values.name} color={values.color} avatar={values.avatar} frame={values.avatarFrame} size={28} />
    <Text size="sm" tone="mu" grow>{t(settings["inherit-image"] === "on" ? "agents.bots.imageInherited" : "agents.bots.imageOwn")}</Text>
    <Switch bind:checked={() => settings["inherit-image"] === "on", (on) => onchange({ "inherit-image": flag(on) })} label={t("agents.bots.inheritImage")} />
  </BotField>
  <BotField term={t("agents.bots.banner")}>
    <Thumbnail image={profile.banner?.image ?? null} width="var(--size-120)" height="var(--space-28)" />
    <Button variant="ghost" size="sm" loose icon={Upload} iconSize={12} onclick={() => void changeBanner()}>{t("agents.bots.bannerChange")}</Button>
    <Stack direction="row" minWidthCss="0">
      {#if pickedBanner !== ""}
        <Text size="xs" tone="di" truncate title={settings.banner}>{pickedBanner}</Text>
      {:else}
        <Text size="xs" tone="di" wrap="nowrap" title={bannerSize}>{bannerSize}</Text>
      {/if}
    </Stack>
  </BotField>
  <BotField term={t("agents.bots.about")}>
    <TextField airy raised bleeding inset="var(--space-9)" bind:value={() => settings.about, (about) => onchange({ about })} label={t("agents.bots.about")} placeholder={t("agents.bots.aboutPlaceholder")} />
  </BotField>
  <BotField term={t("agents.bots.nickname")}>
    <TextField airy raised inset="var(--space-9)" width="var(--size-110)" bind:value={() => settings.nickname, (nickname) => onchange({ nickname })} label={t("agents.bots.nickname")} placeholder={values.name} />
    <Text size="xs" tone="di" grow>{t("agents.bots.nicknameScope")}</Text>
  </BotField>
  <BotNote message={problem} />
</BotCard>
