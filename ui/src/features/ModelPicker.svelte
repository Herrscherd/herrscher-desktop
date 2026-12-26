<script lang="ts">
import { onMount } from "svelte";
import { useLocale } from "../i18n/context";
import {
  Button,
  Chip,
  Icon,
  Listbox,
  ListboxHeading,
  ListboxOption,
  ListboxState,
  Picker,
  PickerSearch,
  PickerSplit,
  Plus,
  SectionLabel,
  Segmented,
  Separator,
  Stack,
  Text,
  TriangleAlert,
} from "../lib/ui";
import { type Effort, effortLabelKey, knownEfforts } from "../model/efforts";
import { fixtureOverlay } from "../model/fixtureOverlay";
import { type HealthSnapshot, noticeLook } from "../model/health";
import { type ProviderNote, providerEntries } from "../model/modelMenu";
import {
  filterModels,
  longContextLabel,
  type ModelOption,
  modelByKey,
  modelKey,
} from "../model/models";
import { chosenAccountOf, shownAccountOf } from "../model/newSession";
import type { AccountLimits } from "../model/providers";
import { shortVendorNames, vendorNames } from "../model/vendors";
import AccountRows from "./AccountRows.svelte";
import BrandMark from "./BrandMark.svelte";

interface Props {
  value?: string;
  effort?: string;
  account?: string;
  open?: boolean;
  accounts: AccountLimits[];
  accountsNote?: string;
  models: ModelOption[];
  snapshot: HealthSnapshot | null;
  onaddprovider: () => void;
}

let {
  value = $bindable(""),
  effort = $bindable(""),
  account = $bindable(""),
  open = $bindable(false),
  accounts,
  accountsNote = "",
  models,
  snapshot,
  onaddprovider,
}: Props = $props();

const { t } = useLocale();
const vendorName = vendorNames();
const shortVendorName = shortVendorNames();
const overlay = fixtureOverlay();
const uid = $props.id();
const listId = `${uid}-list`;
const list = new ListboxState();
let query = $state("");
let browsed = $state("");

onMount(() => {
  if (overlay?.modelMenu === true) {
    open = true;
  }
});

const chosen = $derived(modelByKey(models, value));
const providers = $derived(providerEntries(snapshot, models, accounts));
const searching = $derived(query.trim() !== "");
const shownVendor = $derived(browsed || (chosen?.vendor ?? providers[0]?.name ?? ""));
const shownProvider = $derived(providers.find((entry) => entry.name === shownVendor));
const rows = $derived(
  searching || shownVendor !== "" ? filterModels(models, query, searching ? "" : shownVendor) : [],
);
const onChosenVendor = $derived(chosen !== null && chosen.vendor === shownVendor);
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
const modelName = $derived(chosen?.label ?? t("newSession.modelDefault"));

function optionId(index: number): string {
  return `${uid}-option-${index}`;
}

function noteText(note: ProviderNote): string {
  switch (note.kind) {
    case "accounts":
      return t("newSession.providerAccounts", { count: note.count });
    case "access":
      return t(`newSession.providerAccess.${note.access}`);
    case "label":
      return note.label;
    default:
      return "";
  }
}

function emptyText(): string {
  if (searching) {
    return t("newSession.modelSearchNone");
  }
  if (shownProvider?.note.kind === "trouble" && shownProvider.detail !== null) {
    const look = noticeLook(shownProvider.detail);
    return t(look.key, look.params);
  }
  return t("newSession.modelsNone", { name: vendorName(shownVendor) });
}

function toggleModel(model: ModelOption, close: () => void) {
  const key = modelKey(model);
  const next = key === value ? null : model;
  value = next === null ? "" : key;
  effort = "";
  account = chosenAccountOf(next?.vendor ?? "", account, accounts);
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

function browse(name: string) {
  browsed = name;
  query = "";
  list.rest("selected");
}

function onopen() {
  browsed = "";
  query = "";
  list.rest("selected");
}
</script>

<Picker
  label={t("newSession.model")}
  triggerLabel={t("newSession.modelNamed", { name: modelName })}
  fid="model-popover"
  bind:open
  width={580}
  flush
  headless
  chevron="up"
  align="center"
  popoverGap={14}
  {onopen}
>
  {#snippet content()}
    {#if chosen !== null}
      <BrandMark name={chosen.vendor} size="mark" />
    {/if}
    <Text size="sm">{modelName}</Text>
    {#if triggerEffort !== ""}
      <Text size="sm" tone="di">{triggerEffort}</Text>
    {/if}
    {#if shownAccount !== ""}
      <Text size="sm" tone="di">·</Text>
      <Text size="sm" tone="di">{shownAccount}</Text>
    {/if}
  {/snippet}
  {#snippet panel({ close })}
    <PickerSplit sideWidth="var(--size-196)">
      {#snippet side()}
        <SectionLabel inset>{t("newSession.providers")}</SectionLabel>
        {#each providers as entry (entry.name)}
          <Button
            variant="ghost"
            size="row"
            pressed={!searching && entry.name === shownVendor}
            onclick={() => browse(entry.name)}
          >
            <BrandMark name={entry.name} size="mini" reserve />
            <Text size="md" grow truncate>{vendorName(entry.name)}</Text>
            {#if entry.note.kind === "trouble"}
              <Icon glyph={TriangleAlert} size={12} tone="warn" label={t("newSession.providerTrouble")} />
            {:else if entry.note.kind !== "none"}
              <Text size="xs" tone="di">{noteText(entry.note)}</Text>
            {/if}
          </Button>
        {/each}
        <Stack paddingCss="var(--space-4) 0">
          <Separator />
        </Stack>
        <Button variant="ghost" size="item" icon={Plus} onclick={onaddprovider}>
          {t("newSession.providerAdd")}
        </Button>
      {/snippet}
      <Stack paddingCss="var(--space-2) var(--space-2) var(--space-6)">
        <PickerSearch
          bind:value={query}
          label={t("newSession.modelSearch")}
          placeholder={t("newSession.modelSearch")}
          controls={listId}
          activeId={list.activeId}
          oninput={() => list.rest("first")}
          onkeydown={(event) => list.keydown(event)}
        />
      </Stack>
      <Listbox id={listId} label={t("newSession.model")} {list}>
        {#each rows as model, index (modelKey(model))}
          {@const context = longContextLabel(model.contextWindow)}
          {#if model.vendor !== rows[index - 1]?.vendor}
            <ListboxHeading dense>
              {t("newSession.modelsOf", { name: shortVendorName(model.vendor) })}
            </ListboxHeading>
          {/if}
          <ListboxOption
            id={optionId(index)}
            {index}
            selected={modelKey(model) === value}
            checkFirst
            onchoose={() => toggleModel(model, close)}
          >
            <Stack direction="column" grow>
              <Stack direction="row" gap={2} align="center">
                <Text tone="fg" size="md" weight={500} truncate>{model.label}</Text>
                {#if context !== ""}
                  <Chip tone="info" size="xs">{context}</Chip>
                {/if}
                {#if model.role !== undefined}
                  <Chip size="xs">{t(`newSession.modelRole.${model.role}`)}</Chip>
                {/if}
              </Stack>
              {#if model.description !== undefined}
                <Text size="caption" tone="di" truncate>{model.description}</Text>
              {/if}
            </Stack>
          </ListboxOption>
        {/each}
      </Listbox>
      {#if rows.length === 0 && (searching || shownVendor !== "")}
        <Text as="p" role="status" size="xs" tone="mu" paddingCss="var(--space-8)">{emptyText()}</Text>
      {/if}
      {#if onChosenVendor && efforts.length > 0}
        <Stack direction="row" gap={2} align="center" paddingCss="var(--space-8) var(--space-8) var(--space-6)">
          <Text size="sm" tone="di" width="var(--size-54)">{t("newSession.effort")}</Text>
          <Segmented
            label={t("newSession.effort")}
            options={effortOptions}
            value={chosenEffort}
            onselect={toggleEffort}
            selectOnEnter
          />
        </Stack>
      {/if}
      {#if onChosenVendor && vendorAccounts.length > 0}
        <Stack paddingCss="var(--space-4) 0">
          <Separator />
        </Stack>
        <AccountRows accounts={vendorAccounts} selected={account} onselect={toggleAccount} />
      {/if}
      {#if accountsNote !== ""}
        <Text as="p" role="status" size="xs" tone="mu" paddingCss="var(--space-8)">{accountsNote}</Text>
      {/if}
    </PickerSplit>
  {/snippet}
</Picker>
