<script lang="ts">
import { useLocale } from "../i18n/context";
import { Button, Card, Check, Code, Copy, Dot, Spacer, Stack, Text } from "../lib/ui";
import { forgeFacts } from "../model/firstRun";
import { formatDateTime } from "../model/format";
import { type HealthCheck, noticeLook, remedyCommand, stateLook } from "../model/health";

interface Props {
  check: HealthCheck;
}

let { check }: Props = $props();

const { language, t } = useLocale();
const look = $derived(stateLook(check.state));
const detail = $derived(check.detail === null ? null : noticeLook(check.detail));
const detailText = $derived(detail === null ? null : t(detail.key, detail.params));
const showsDetail = $derived(detailText !== null && detailText !== t(look.key));
const remedy = $derived(check.remedy === null ? null : noticeLook(check.remedy));
const command = $derived(check.remedy === null ? null : remedyCommand(check.remedy));
const facts = $derived(forgeFacts(check));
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

<Card>
  <Stack gap={2}>
    <Stack direction="row" gap={2} align="center">
      <Dot tone={look.tone} />
      <Text weight={500}>{check.name}</Text>
      {#if check.account !== ""}
        <Text size="sm" tone="di" mono>{check.account}</Text>
      {/if}
      {#if check.isDefault}
        <Text size="xs" tone="di">{t("firstRun.default")}</Text>
      {/if}
      <Spacer />
      <Text size="sm" tone="mu">{t(look.key)}</Text>
    </Stack>
    {#each facts as fact (fact.label)}
      <Text size="sm" tone="mu">{t(fact.label)}: <Text size="sm" tone="tx" mono>{fact.isDate ? formatDateTime(language, fact.value) : fact.value}</Text></Text>
    {/each}
    {#if showsDetail}
      <Text size="sm" tone="mu">{detailText}</Text>
    {/if}
    {#if remedy !== null}
      <Text size="sm" tone="mu">{t(remedy.key, remedy.params)}</Text>
    {/if}
    {#if command !== null}
      <Stack direction="row" gap={2} align="center" wrap>
        <Code>{command}</Code>
        <Button
          size="sm"
          icon={copied ? Check : Copy}
          onclick={() => copyCommand(command)}>{copied ? t("firstRun.copied") : t("firstRun.copy")}</Button
        >
      </Stack>
    {/if}
  </Stack>
</Card>
