<script lang="ts">
import { useLocale } from "../i18n/context";
import {
  Button,
  Chip,
  Listbox,
  ListboxHeading,
  ListboxOption,
  Picker,
  PickerSearch,
  PickerSplit,
  Text,
} from "../lib/ui";
import { initialActive, listboxKeyAction, stepActive } from "../model/listbox";
import {
  contextLabel,
  filterModels,
  type ModelOption,
  modelByKey,
  modelKey,
  vendorsOf,
} from "../model/models";

interface Props {
  value?: string;
  models: ModelOption[];
}

let { value = $bindable(""), models }: Props = $props();

interface Row {
  key: string;
  label: string;
  model: ModelOption | null;
}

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
  close(true);
}

function pickVendor(name: string) {
  vendor = name;
  active = 0;
}

function onkey(event: KeyboardEvent, close: (restoreFocus: boolean) => void) {
  const action = listboxKeyAction(event.key);
  if (action === null || (action === "choose" && event.target instanceof HTMLButtonElement)) {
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
  active = stepActive(rows.length, active, action);
}
</script>

<Picker
  label={t("newSession.model")}
  triggerLabel={triggerLabel}
  bind:open
  width={580}
  triggerWidth={209}
  align="start"
  onopen={() => {
    active = initialActive(rows.length, selectedIndex);
  }}
  onkey={onkey}
>
  {#snippet content()}
    {chosen?.label ?? t("newSession.modelDefault")}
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
    </PickerSplit>
  {/snippet}
</Picker>

