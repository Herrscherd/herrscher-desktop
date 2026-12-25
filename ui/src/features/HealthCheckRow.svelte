<script lang="ts">
import { useLocale } from "../i18n/context";
import { Button, Check, Chip, Code, Copy, Spacer, Stack, Text } from "../lib/ui";
import { type HealthCheck, identityLabel, noticeLook, remedyCommand, stateLook } from "../model/health";
import BrandMark from "./BrandMark.svelte";

interface Props {
  check: HealthCheck;
}

let { check }: Props = $props();

const { t } = useLocale();
const look = $derived(stateLook(check.state));
const chipTone = $derived(look.tone === "idle" ? "neutral" : look.tone);
const detail = $derived(check.detail === null ? null : noticeLook(check.detail));
const detailText = $derived(detail === null ? null : t(detail.key, detail.params));
const showsDetail = $derived(detailText !== null && detailText !== t(look.key));
const remedy = $derived(check.remedy === null ? null : noticeLook(check.remedy));
const command = $derived(check.remedy === null ? null : remedyCommand(check.remedy));
let copied = $state(false);

async function copyCommand(value: string) {
  try {
    await navigator.clipboard.writeText(value);
    copied = true;
  } catch {
    copied = false;
  }
}
</script>

<Stack direction="row" gap={3} align="start" paddingCss="var(--space-10) var(--space-14)">
  <BrandMark name={check.name} size="md" letters={2} />
  <Stack direction="column" grow gapCss="var(--space-6)">
    <Stack direction="row" gap={2} align="center" minHeight="var(--size-26)">
      <Text tone="fg" size="md" weight={500}>{identityLabel(check, t)}</Text>
      {#if check.account !== ""}
        <Text size="caption" tone="di" mono truncate>{check.account}</Text>
      {/if}
      {#if check.isDefault}
        <Chip outline>{t("health.default")}</Chip>
      {/if}
      <Spacer />
      <Chip tone={chipTone}>{t(look.key)}</Chip>
    </Stack>
    {#if showsDetail}
      <Text size="caption" tone="mu">{detailText}</Text>
    {/if}
    {#if remedy !== null}
      <Text size="caption" tone="mu">{t(remedy.key, remedy.params)}</Text>
    {/if}
    {#if command !== null}
      <Stack direction="row" gap={2} align="center" wrap>
        <Code>{command}</Code>
        <Button variant="outline" size="sm" icon={copied ? Check : Copy} onclick={() => copyCommand(command)}>{copied ? t("health.copied") : t("health.copy")}</Button>
      </Stack>
    {/if}
  </Stack>
</Stack>
