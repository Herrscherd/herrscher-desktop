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
import { brandInitial } from "../model/agents";
import { type Effort, effortLabelKey, knownEfforts } from "../model/efforts";
import {
  initialActive,
  isNativeChoice,
  type KeyTarget,
  listboxKeyAction,
  moveActive,
} from "../model/listbox";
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
const uid = $props.id();
const listId = `${uid}-list`;
let open = $state(false);
let query = $state("");
let vendor = $state("");
let active = $state(-1);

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
const selectedIndex = $derived(rows.findIndex((row) => row.key === value));
const activeId = $derived(active >= 0 && active < rows.length ? optionId(active) : undefined);
const triggerLabel = $derived(
  t("newSession.modelNamed", { name: chosen?.label ?? t("newSession.modelDefault") }),
);

function optionId(index: number): string {
  return `${uid}-option-${index}`;
}

function choose(row: Row, close: (restoreFocus: boolean) => void) {
  value = row.key;
  effort = "";
  account = chosenAccountOf(row.model?.vendor ?? "", account, accounts);
  close(true);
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

function initialOf(name: string): string {
  return name.slice(0, 1).toLocaleUpperCase();
}

function pickVendor(name: string) {
  vendor = name;
  active = 0;
}

function keyTargetOf(event: KeyboardEvent): KeyTarget {
  const target = event.target;
  return {
    tagName: target instanceof Element ? target.tagName : "",
    inputType: target instanceof HTMLInputElement ? target.type : "",
  };
}

function onkey(event: KeyboardEvent, close: (restoreFocus: boolean) => void) {
  const action = listboxKeyAction(event.key);
  if (action === null || (action === "choose" && isNativeChoice(keyTargetOf(event)))) {
    return;
  }
  if ((action === "first" || action === "last") && event.target instanceof HTMLInputElement) {
    return;
  }
  event.preventDefault();
  if (action === "choose") {
    const row = rows[active];
    if (row !== undefined) {
      choose(row, close);
    }
    return;
  }
  active = moveActive(rows.length, active, action);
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
    active = initialActive(rows.length, selectedIndex);
  }}
  onkey={onkey}
>
  {#snippet content()}
    {#if chosen !== null && brandInitial(chosen.vendor) !== ""}
      <Monogram letter={brandInitial(chosen.vendor)} size="mark" />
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
            onclick={() => pickVendor(name)}>{name}</Button
          >
        {/each}
      {/snippet}
      <PickerSearch
        bind:value={query}
        label={t("newSession.modelSearch")}
        placeholder={t("newSession.modelSearch")}
        controls={listId}
        {activeId}
        oninput={() => {
          active = 0;
        }}
      />
      <Listbox id={listId} label={t("newSession.model")} {activeId}>
        {#each rows as row, index (row.key)}
          {@const previousVendor = rows[index - 1]?.model?.vendor}
          {@const context = row.model === null ? "" : contextLabel(row.model.contextWindow)}
          {#if row.model !== null && row.model.vendor !== previousVendor}
            <ListboxHeading>{row.model.vendor}</ListboxHeading>
          {/if}
          <ListboxOption
            id={optionId(index)}
            selected={row.key === value}
            active={index === active}
            onchoose={() => choose(row, close)}
            onhover={() => {
              active = index;
            }}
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
            <Stack direction="row" gap={2} align="center" paddingCss="8px 8px 6px">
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
                <Button
                  variant="ghost"
                  size="account"
                  pressed={account === entry.account}
                  onclick={() => toggleAccount(entry.account)}
                >
                  <Monogram
                    letter={initialOf(entry.account)}
                    size="xs"
                    tone="account"
                    fill={accountFills[index % accountFills.length] ?? accountFills[0]}
                  />
                  <Stack direction="column" gap={0} grow>
                    <Text tone="tx" size="md" dense truncate>{entry.account}</Text>
                    <Text tone="di" size="xs" dense truncate>{accountDetailOf(entry)}</Text>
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

