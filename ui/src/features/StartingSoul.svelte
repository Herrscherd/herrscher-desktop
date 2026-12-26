<script lang="ts">
import type { Failure } from "../daemon";
import { useLocale } from "../i18n/context";
import { Button, Notice, RadioCards, Stack, Text, TextArea } from "../lib/ui";
import type { AgentStudio, SoulTemplate } from "../model/agentStudio";
import { failureDetail, failureLead } from "../model/failure";
import SoulPrompt from "./SoulPrompt.svelte";
import { soulTemplateLook } from "./soulTemplateLook";

interface Props {
  studio: AgentStudio;
  templates: readonly SoulTemplate[];
  failure: Failure | null;
  picked: string | null;
  written: string | null;
  disabled: boolean;
  onpick: (template: string) => void;
}

let { studio, templates, failure, picked, written = $bindable(null), disabled, onpick }: Props = $props();

const { t } = useLocale();
let prompt: SoulPrompt | undefined = $state();

const cards = $derived(
  templates.map(({ name, description, icon }) => ({ value: name, title: name, description, ...soulTemplateLook(icon) })),
);
const typing = $derived(written !== null || cards.length === 0);
</script>

{#snippet editor()}
  <TextArea
    bind:value={() => written ?? "", (soul) => (written = soul)}
    framed
    label={t("agents.create.soul")}
    placeholder={t("agents.create.soulPlaceholder")}
  />
{/snippet}

{#snippet describe()}
  <SoulPrompt
    bind:this={prompt}
    soul={written ?? ""}
    {studio}
    tinted
    label={t("agents.create.describeLabel")}
    placeholder={t("agents.create.describePlaceholder")}
    unavailable={t("agents.create.describeUnavailable")}
    onsoul={(soul) => (written = soul)}
    fid="agent-describe"
  >
    <Button variant="ghost" size="sm" {disabled} onclick={() => void prompt?.submit()}>{t("agents.create.describe")}</Button>
  </SoulPrompt>
{/snippet}

<Stack direction="column" gapCss="var(--space-8)" paddingCss="var(--space-6) 0 var(--space-10)">
  <Stack direction="row" align="center" justify="between" gap={2}>
    <Text size="sm" tone="mu">{t("agents.create.soul")}</Text>
    <Text size="xs" tone="di">{t("agents.create.soulLater")}</Text>
  </Stack>
  {#if failure !== null}
    <Notice lead={failureLead(failure, t)} detail={failureDetail(failure, t)} />
  {/if}
  {#if cards.length > 0}
    <RadioCards label={t("agents.create.soul")} {cards} value={written === null ? picked : null} {disabled} {onpick} />
  {/if}
  {#if typing}
    {@render editor()}
  {/if}
  {@render describe()}
</Stack>
