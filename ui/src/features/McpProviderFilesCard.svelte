<script lang="ts">
import { useLocale } from "../i18n/context";
import { Card, Check, Chip, LogoTile, RefreshCw, Shield, Stack, Text, TriangleAlert } from "../lib/ui";
import type { ProviderFile } from "../model/mcpBoard";
import BrandMark from "./BrandMark.svelte";

interface Props {
  files: readonly ProviderFile[];
}

let { files }: Props = $props();

const { t } = useLocale();

const looks = {
  current: { tone: "ok", icon: Check },
  stale: { tone: "warn", icon: RefreshCw },
  consent: { tone: "warn", icon: Shield },
  failed: { tone: "err", icon: TriangleAlert },
} as const;

function placeOf({ file, section, tracked, worktree }: ProviderFile): string {
  if (tracked) {
    return t("mcp.providers.tracked", { file });
  }
  if (section !== "") {
    return t("mcp.providers.section", { file, section });
  }
  return worktree ? t("mcp.providers.worktree", { file }) : file;
}
</script>

<Card bare clip fid="mcp-providers">
  {#snippet header()}
    <Text size="md" weight={500} tone="fg" grow>{t("mcp.providers.title")}</Text>
    <Text size="xs" tone="di" weight={400}>{t("mcp.providers.note")}</Text>
  {/snippet}
  <Stack direction="column">
    {#each files as file (file.provider)}
      {@const look = looks[file.state]}
      <Stack direction="row" gap={2} align="center" minHeight="var(--size-36)" paddingCss="0 var(--space-14)" divided>
        <LogoTile size={20} well="strong"><BrandMark name={file.provider} size="logo" /></LogoTile>
        <Stack direction="column" grow>
          <Text size="md" tone="fg" lineHeight="1.25" truncate>{file.name}</Text>
          <Text fontSize="var(--fs-10-5)" tone="di" mono lineHeight="1.25" wrap="anywhere">{placeOf(file)}</Text>
        </Stack>
        <Chip tone={look.tone} size="xs" icon={look.icon} iconSize={10}>{t(`mcp.providers.state.${file.state}`)}</Chip>
      </Stack>
    {/each}
  </Stack>
</Card>
