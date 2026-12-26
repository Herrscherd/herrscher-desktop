<script lang="ts">
import { useLocale } from "../i18n/context";
import { Button, Check, Icon, Monogram, SectionLabel, Stack, Text } from "../lib/ui";
import { accountDetailOf } from "../model/newSession";
import { type AccountLimits, maxUsedPercent } from "../model/providers";
import { vendorNames } from "../model/vendors";
import BrandMark from "./BrandMark.svelte";

interface Props {
  accounts: AccountLimits[];
  selected: string;
  disabled?: boolean;
  onselect: (account: string) => void;
}

let { accounts, selected, disabled = false, onselect }: Props = $props();

const accountFills = ["var(--tx)", "var(--title)", "var(--mu)"] as const;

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
  {#snippet accountMark(letter: string)}
    <Monogram
      {letter}
      size="xs"
      tone="account"
      fill={accountFills[index % accountFills.length] ?? accountFills[0]}
    />
  {/snippet}
  <Button
    variant="ghost"
    size="account"
      {disabled}
    pressed={selected === entry.account}
    onclick={() => onselect(entry.account)}
  >
    <BrandMark name={entry.account} size="xs" mark={accountMark} />
    <Stack direction="column" gap={0} grow>
      <Text tone="tx" size="md" dense truncate>{entry.account}</Text>
      <Text tone="di" size="xs" dense truncate>{accountDetailOf(entry, vendorName)}</Text>
    </Stack>
    <Text tone="di" size="xs">{usedPercentOf(entry)}</Text>
    {#if selected === entry.account}
      <Icon glyph={Check} size={13} tone="fg" />
    {/if}
  </Button>
{/each}
