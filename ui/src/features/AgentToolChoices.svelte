<script lang="ts">
import { useLocale } from "../i18n/context";
import { Checkbox, Stack, Text } from "../lib/ui";
import type { MCPRegistryRow } from "../model/mcp";

interface Props {
  servers: readonly MCPRegistryRow[];
  chosen: readonly string[];
  disabled: boolean;
  ontoggle: (server: string, on: boolean) => void;
}

let { servers, chosen, disabled, ontoggle }: Props = $props();

const { t } = useLocale();
</script>

<Stack direction="column" grow minWidthCss="0">
  {#each servers as server (server.name)}
    <Stack direction="row" align="center" gap={2} height="var(--size-30)">
      <Checkbox
        checked={chosen.includes(server.name)}
        label={server.name}
        {disabled}
        onchange={(on) => ontoggle(server.name, on)}
      />
      <Text size="sm" mono tone="fg" truncate width="var(--size-96)" title={server.name}>{server.name}</Text>
      <Text size="caption" fontSize="var(--fs-11-5)" tone="di" truncate minWidth="0" title={server.description}>{server.description ?? ""}</Text>
    </Stack>
  {:else}
    <Stack direction="row" align="center" height="var(--size-30)">
      <Text size="xs" tone="di">{t("agents.create.noTools")}</Text>
    </Stack>
  {/each}
</Stack>
