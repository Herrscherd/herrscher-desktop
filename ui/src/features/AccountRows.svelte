<script lang="ts">
import { useLocale } from "../i18n/context";
import { Button, Check, Icon, Monogram, SectionLabel, Stack, Text } from "../lib/ui";
import { accountDetailOf } from "../model/newSession";
import { type AccountLimits, accountFillAt, accountInitialOf, accountTitleOf, maxUsedPercent } from "../model/providers";
import { vendorNames } from "../model/vendors";

interface Props {
  accounts: AccountLimits[];
  selected: string;
  onselect: (account: string) => void;
}

let { accounts, selected, onselect }: Props = $props();

const { t } = useLocale();
const vendorName = vendorNames();

function usedPercentOf(entry: AccountLimits): string {
  const percent = maxUsedPercent(entry);
  return percent === null ? "" : `${percent} %`;
}
</script>

<SectionLabel inset>
  {t("newSession.accountHeading")}
  {#snippet aside()}
    <Text size="xs" tone="di">{t("newSession.accountFallback")}</Text>
  {/snippet}
</SectionLabel>
{#each accounts as entry, index (entry.account)}
  <Button
    variant="ghost"
    size="account"
    pressed={selected === entry.account}
    disabled={entry.connection === "disconnected"}
    onclick={() => onselect(entry.account)}
  >
    <Monogram
      letter={accountInitialOf(entry)}
      size="xs"
      tone="account"
      leading="1.45"
      fill={accountFillAt(index)}
    />
    <Stack direction="column" gap={0} grow>
      <Text tone="tx" size="md" dense truncate>{accountTitleOf(entry)}</Text>
      <Text tone="di" size="xs" dense truncate>{accountDetailOf(entry, vendorName, t)}</Text>
    </Stack>
    {#if entry.authMode === "key"}
      <Text tone="di" size="xs" title={t("newSession.accountBilled")}>$</Text>
    {:else}
      <Text tone="di" size="xs" numeric>{usedPercentOf(entry)}</Text>
    {/if}
    {#if selected === entry.account}
      <Icon glyph={Check} size={13} strokeWidth={2} tone="fg" />
    {/if}
  </Button>
{/each}
