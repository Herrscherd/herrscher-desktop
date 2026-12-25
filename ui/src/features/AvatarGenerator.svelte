<script lang="ts">
import { useLocale } from "../i18n/context";
import { Button, Icon, Inset, RefreshCw, Stack, Text, TextArea, VaryGlyph } from "../lib/ui";
import type { AvatarTries } from "../model/agentStudio";
import type { AgentOption } from "../model/agents";
import { formatDollars } from "../model/format";
import AgentMonogram from "./AgentMonogram.svelte";
import AvatarChoices from "./AvatarChoices.svelte";

interface Props {
  made: AvatarTries | null;
  agents: readonly AgentOption[];
  avatar: string;
  busy: boolean;
  onpick: (avatar: string) => void;
  ongenerate: (prompt: string, from: string | null) => Promise<boolean>;
}

let { made, agents, avatar, busy, onpick, ongenerate }: Props = $props();

const { language, t } = useLocale();
let typed = $state<string | null>(null);
const prompt = $derived(typed ?? made?.prompt ?? "");
const tries = $derived(made?.tries ?? []);
const chosen = $derived(tries.indexOf(avatar) + 1);
const painter = $derived(agents.find((agent) => agent.name === made?.agent) ?? null);
const makers = $derived([made?.agent ?? "", made?.generator ?? ""].filter((maker) => maker !== "").join(", "));

async function generate(from: string | null) {
  if (await ongenerate(prompt.trim(), from)) {
    typed = null;
  }
}
</script>

<Inset tone="field">
  {#if painter !== null}
    <AgentMonogram name={painter.name} color={painter.color} avatar={painter.avatar} frame={painter.avatarFrame} size={18} />
  {/if}
  <TextArea variant="inline" bind:value={() => prompt, (next) => { typed = next; }} label={t("agents.image.prompt")} placeholder={t("agents.image.promptPlaceholder")} />
  <Button variant="secondary" size="sm" loose disabled={busy || prompt.trim() === ""} onclick={() => generate(null)}>
    <Icon glyph={RefreshCw} size={12} />
    {t(tries.length === 0 ? "agents.image.generate" : "agents.image.regenerate")}
  </Button>
</Inset>
{#if made !== null && tries.length > 0}
  <Stack direction="row" align="center" gapCss="var(--space-12)" wrap>
    <AvatarChoices avatars={tries} chosen={avatar} altKey="agents.image.try" {onpick} />
    <Stack direction="column" gapCss="var(--space-6)" align="start" marginCss="0 0 0 var(--space-4)">
      {#if chosen > 0}
        <Button variant="ghost" size="sm" loose disabled={busy} onclick={() => generate(avatar)}>
          <Icon glyph={VaryGlyph} size={13} />
          {t("agents.image.vary", { number: chosen })}
        </Button>
      {/if}
      <Stack direction="column">
        <Text size="xs" tone="di" lineHeight="1.4">{makers}</Text>
        <Text size="xs" tone="di" lineHeight="1.4">
          {t(tries.length === 1 ? "agents.image.cost.one" : "agents.image.cost.many", {
            count: tries.length,
            cost: formatDollars(made.cost, { writtenIn: language }),
          })}
        </Text>
      </Stack>
    </Stack>
  </Stack>
{/if}
