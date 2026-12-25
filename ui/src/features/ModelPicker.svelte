<script lang="ts">
import { useLocale } from "../i18n/context";
import {
  Button,
  Check,
  Chip,
  Icon,
  Listbox,
  ListboxHeading,
  ListboxOption,
  ListboxState,
  Monogram,
  Picker,
  PickerSearch,
  PickerSplit,
  SectionLabel,
  Segmented,
  Separator,
  Stack,
  Text,
} from "../lib/ui";
import { type Effort, effortLabelKey, knownEfforts } from "../model/efforts";
import {
  contextLabel,
  filterModels,
  type ModelOption,
  modelByKey,
  modelKey,
  vendorsOf,
} from "../model/models";
import { accountDetailOf, chosenAccountOf, shownAccountOf } from "../model/newSession";
import { type AccountLimits, maxUsedPercent } from "../model/providers";
import { vendorNames } from "../model/vendors";
import BrandMark from "./BrandMark.svelte";

interface Props {
  value?: string;
  effort?: string;
  account?: string;
  accounts?: AccountLimits[];
  models: ModelOption[];
}

let {
  value = $bindable(""),
  effort = $bindable(""),
  account = $bindable(""),
  accounts = [],
  models,
}: Props = $props();

interface Row {
  key: string;
  label: string;
  model: ModelOption | null;
}

const accountFills = ["var(--tx)", "var(--title)", "var(--mu)"] as const;
const { t } = useLocale();
const vendorName = vendorNames();
const uid = $props.id();
const listId = `${uid}-list`;
let open = $state(false);
const list = new ListboxState();
let query = $state("");
let vendor = $state("");

const browsing = $derived(query.trim() === "" && vendor === "");
const rows = $derived<Row[]>([
  ...(browsing ? [{ key: "", label: t("newSession.modelDefault"), model: null }] : []),
  ...filterModels(models, query, vendor).map((model) => ({
    key: modelKey(model),
    label: model.label,
    model,
  })),
]);
const vendors = $derived(vendorsOf(models));
const chosen = $derived(modelByKey(models, value));
const efforts = $derived(knownEfforts(chosen?.efforts ?? []));
const chosenEffort = $derived(efforts.find((level) => level === effort));
const effortOptions = $derived(
  efforts.map((level) => ({ value: level, label: effortName(level) })),
);
const triggerEffort = $derived(chosenEffort === undefined ? "" : effortName(chosenEffort));
const vendorAccounts = $derived(
  accounts.filter((entry) => entry.vendor === (chosen?.vendor ?? "") && entry.account !== ""),
);
const shownAccount = $derived(shownAccountOf(chosen?.vendor ?? "", account, accounts));
const triggerLabel = $derived(
  t("newSession.modelNamed", { name: chosen?.label ?? t("newSession.modelDefault") }),
);

function optionId(index: number): string {
  return `${uid}-option-${index}`;
}

function choose(row: Row, close: () => void) {
  value = row.key;
  effort = "";
  account = chosenAccountOf(row.model?.vendor ?? "", account, accounts);
  close();
}

function effortName(level: Effort) {
  return t(effortLabelKey(level));
}

function toggleEffort(level: Effort) {
  effort = effort === level ? "" : level;
}

function toggleAccount(name: string) {
  account = account === name ? "" : name;
}

function usedPercentOf(entry: AccountLimits): string {
  const percent = maxUsedPercent(entry);
  return percent === null ? "" : `${percent} %`;
}

function pickVendor(name: string) {
  vendor = name;
  list.rest("first");
}
</script>

<Picker
  chevronSize={12}
  label={t("newSession.model")}
  triggerLabel={triggerLabel}
  bind:open
  width={580}
  flush
  align="start"
  onopen={() => {
    list.rest("selected");
  }}
>
  {#snippet content()}
    {#if chosen !== null}
      <BrandMark name={chosen.vendor} size="mark" />
    {/if}
    <Text size="sm">{chosen?.label ?? t("newSession.modelDefault")}</Text>
    {#if triggerEffort !== ""}
      <Text size="sm" tone="di">{triggerEffort}</Text>
    {/if}
    {#if shownAccount !== ""}
      <Text size="sm" tone="di">·</Text>
      <Text size="sm" tone="di">{shownAccount}</Text>
    {/if}
  {/snippet}
  {#snippet panel({ close })}
    <PickerSplit sideWidth="196px">
      {#snippet side()}
        <Button
          variant="ghost"
          size="row"
          pressed={vendor === ""}
          onclick={() => pickVendor("")}>{t("newSession.allVendors")}</Button
        >
        {#each vendors as name (name)}
          <Button
            variant="ghost"
            size="row"
            pressed={vendor === name}
            onclick={() => pickVendor(name)}>{vendorName(name)}</Button
          >
        {/each}
      {/snippet}
      <PickerSearch
        bind:value={query}
        label={t("newSession.modelSearch")}
        placeholder={t("newSession.modelSearch")}
        controls={listId}
        activeId={list.activeId}
        oninput={() => list.rest("first")}
        onkeydown={(event) => list.keydown(event)}
      />
      <Listbox id={listId} label={t("newSession.model")} {list}>
        {#each rows as row, index (row.key)}
          {@const previousVendor = rows[index - 1]?.model?.vendor}
          {@const context = row.model === null ? "" : contextLabel(row.model.contextWindow)}
          {#if row.model !== null && row.model.vendor !== previousVendor}
            <ListboxHeading>{vendorName(row.model.vendor)}</ListboxHeading>
          {/if}
          <ListboxOption
            id={optionId(index)}
            {index}
            selected={row.key === value}
            onchoose={() => choose(row, close)}
          >
            <Text tone="fg" size="md" truncate>{row.label}</Text>
            {#if context !== ""}
              <Chip tone="info" size="xs">{context}</Chip>
            {/if}
          </ListboxOption>
        {/each}
      </Listbox>
      {#if efforts.length > 0 || vendorAccounts.length > 0}
        <Stack direction="column" gap={1}>
          {#if efforts.length > 0}
            <Stack direction="row" gap={2} align="center" paddingCss="var(--space-8) var(--space-8) var(--space-6)">
              <Text size="sm" tone="di" width="54px">{t("newSession.effort")}</Text>
              <Segmented
                label={t("newSession.effort")}
                options={effortOptions}
                value={chosenEffort}
                onselect={toggleEffort}
                selectOnEnter
              />
            </Stack>
          {/if}
          {#if vendorAccounts.length > 0}
            <Separator />
            <Stack direction="column" gap={0}>
              <SectionLabel inset>
                {t("newSession.accountHeading")}
                {#snippet aside()}
                  <Text size="xs" tone="di">{t("newSession.accountFallback")}</Text>
                {/snippet}
              </SectionLabel>
              {#each vendorAccounts as entry, index (entry.account)}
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
                  pressed={account === entry.account}
                  onclick={() => toggleAccount(entry.account)}
                >
                  <BrandMark name={entry.account} size="xs" mark={accountMark} />
                  <Stack direction="column" gap={0} grow>
                    <Text tone="tx" size="md" dense truncate>{entry.account}</Text>
                    <Text tone="di" size="xs" dense truncate>{accountDetailOf(entry, vendorName)}</Text>
                  </Stack>
                  <Text tone="di" size="xs">{usedPercentOf(entry)}</Text>
                  {#if account === entry.account}
                    <Icon glyph={Check} size={13} tone="fg" />
                  {/if}
                </Button>
              {/each}
            </Stack>
          {/if}
        </Stack>
      {/if}
    </PickerSplit>
  {/snippet}
</Picker>

