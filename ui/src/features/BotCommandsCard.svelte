<script lang="ts">
import { useLocale } from "../i18n/context";
import { Chip, SquareSlash, Text } from "../lib/ui";
import type { BotCommands } from "../model/agentBot";
import BotCard from "./BotCard.svelte";
import BotField from "./BotField.svelte";
import BotText from "./BotText.svelte";

interface Props {
  commands: BotCommands;
}

let { commands }: Props = $props();

const { t } = useLocale();
</script>

<BotCard title={t("agents.bots.commands")} glyph={SquareSlash}>
  {#snippet trail()}
    <Chip size="xs" tone={commands.registered ? "ok" : "warn"}>{t(commands.registered ? "agents.bots.registered" : "agents.bots.unregistered")}</Chip>
  {/snippet}
  {#each commands.items as command, index (command.name)}
    <BotField first={index === 0} command term={command.name}>
      <Text size="sm" tone="mu" grow><BotText parts={command.description} /></Text>
    </BotField>
  {/each}
</BotCard>
