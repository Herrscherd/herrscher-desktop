<script lang="ts">
import { useLocale } from "../i18n/context";
import { Bot, Field, Fields, Icon, Listbox, ListboxOption, Picker, SectionLabel, Stack, SvgMark, Text } from "../lib/ui";
import { accountDetailOf } from "../model/newSession";
import { type AccountLimits, accountTitle, accountTitleOf } from "../model/providers";
import { vendorNames } from "../model/vendors";

interface Props {
  agent: string;
  brand: string | null;
  model: string;
  effort: string;
  account: string;
  contextPercent: number | null;
  accounts: AccountLimits[];
  blocked?: string | undefined;
  onaccount: (account: string) => void;
}

let { agent, brand, model, effort, account, contextPercent, accounts, blocked = undefined, onaccount }: Props = $props();

const { t } = useLocale();
const vendorName = vendorNames();
const uid = $props.id();
const listId = `${uid}-accounts`;
let open = $state(false);
const owned = $derived(accounts.filter((entry) => entry.vendor === agent));
const shownModel = $derived(model === "" ? vendorName(agent) : model);
const triggerLabel = $derived([t("composer.model"), [shownModel, effort].filter((part) => part !== "").join(" ")].join(": "));
const facts = $derived(
  [
    { term: t("subagents.detail.model"), value: model },
    { term: t("composer.model.effort"), value: effort },
    { term: t("composer.model.account"), value: accountTitle(accounts, agent, account) },
    {
      term: t("subagents.detail.context"),
      value: contextPercent === null ? "" : t("composer.model.contextShare", { percent: contextPercent }),
    },
  ].filter((fact) => fact.value !== ""),
);
</script>

<Picker
  variant="ghost"
  label={t("composer.model")}
  {triggerLabel}
  bind:open
  width={280}
  align="start"
>
  {#snippet content()}
    {#if brand === null}
      <Icon glyph={Bot} size={13} tone="agent" />
    {:else}
      <SvgMark svg={brand} size={13} />
    {/if}
    <Text size="sm" tone="tx" truncate>{shownModel}</Text>
    {#if effort !== ""}
      <Text size="sm" tone="di">{effort}</Text>
    {/if}
  {/snippet}
  {#snippet panel({ close })}
    <Stack gap={3} padding={2}>
      <Fields title={vendorName(agent)}>
        {#each facts as fact (fact.term)}
          <Field term={fact.term} variant="compact"><Text size="sm" tone="tx" truncate>{fact.value}</Text></Field>
        {/each}
      </Fields>
      {#if owned.length > 0}
        <Stack gap={1}>
          <SectionLabel>{t("composer.model.accounts")}</SectionLabel>
          {#if blocked !== undefined}
            <Text tone="di" size="caption">{blocked}</Text>
          {/if}
          <Listbox id={listId} label={t("composer.model.accounts")} tabbable>
            {#each owned as entry, index (entry.account)}
              <ListboxOption
                id={`${uid}-account-${index}`}
                {index}
                selected={entry.account === account}
                roomy
                disabled={blocked !== undefined}
                onchoose={() => {
                  if (entry.account !== account) {
                    onaccount(entry.account);
                  }
                  close();
                }}
              >
                <Stack>
                  <Text tone="fg" size="md" truncate>{accountTitleOf(entry)}</Text>
                  <Text tone="di" size="caption" truncate>{accountDetailOf(entry, vendorName, t)}</Text>
                </Stack>
              </ListboxOption>
            {/each}
          </Listbox>
        </Stack>
      {/if}
    </Stack>
  {/snippet}
</Picker>
