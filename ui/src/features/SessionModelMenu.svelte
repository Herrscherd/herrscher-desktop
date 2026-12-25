<script lang="ts">
import { useLocale } from "../i18n/context";
import { Picker, Separator, Stack, Text } from "../lib/ui";
import type { AccountLimits } from "../model/providers";
import AccountRows from "./AccountRows.svelte";
import BrandMark from "./BrandMark.svelte";

interface Props {
  vendor: string;
  model: string;
  effort: string;
  account: string;
  accounts: AccountLimits[];
  disabled?: boolean;
  onaccount: (account: string) => void;
}

let { vendor, model, effort, account, accounts, disabled = false, onaccount }: Props = $props();

const { t } = useLocale();
const owned = $derived(accounts.filter((entry) => entry.vendor === vendor && entry.account !== ""));
const shownModel = $derived(model === "" ? t("newSession.modelDefault") : model);
</script>

<Picker
  variant="ghostText"
  chevronSize={12}
  label={t("newSession.model")}
  triggerLabel={t("newSession.modelNamed", { name: shownModel })}
  width={300}
  align="start"
>
  {#snippet content()}
    <BrandMark name={vendor} size="mark" />
    <Text size="sm">{shownModel}</Text>
    {#if effort !== ""}
      <Text size="sm" tone="di">{effort}</Text>
    {/if}
  {/snippet}
  {#snippet panel({ close })}
    <Stack direction="column" gap={1} paddingCss="var(--space-6) var(--space-8)">
      <Text size="md" tone="fg">{shownModel}</Text>
      {#if effort !== ""}
        <Text size="xs" tone="di">{t("newSession.effort")}: {effort}</Text>
      {/if}
      <Text size="xs" tone="di">{t("composer.modelFixed")}</Text>
    </Stack>
    {#if owned.length > 0}
      <Separator />
      <AccountRows
        accounts={owned}
        selected={account}
        {disabled}
        onselect={(name) => {
          if (name !== account) {
            onaccount(name);
          }
          close();
        }}
      />
    {/if}
  {/snippet}
</Picker>
