<script lang="ts">
import { useLocale } from "../i18n/context";
import { Button, IconButton, Plus, Popover, Stack, Text, TextField } from "../lib/ui";
import { patternRefusal } from "../model/surfaceSettings";

interface Props {
  domains: readonly string[];
  adding: boolean;
  disabled: boolean;
  problem: string | undefined;
  onadd: (pattern: string) => void;
  onremove: (domain: string) => void;
}

let { domains, adding, disabled, problem, onadd, onremove }: Props = $props();

const { t } = useLocale();
let editing = $state(false);
let draft = $state("");
let openMenu = $state<string | null>(null);
const refusal = $derived(draft.trim() === "" ? null : patternRefusal(draft, domains));
const refusalText = $derived(refusal === "known" ? t("surfaces.domains.refusedKnown") : null);
const canAdd = $derived(!disabled && !adding && draft.trim() !== "" && refusal === null);

function submit() {
  if (!canAdd) {
    return;
  }
  onadd(draft.trim());
  editing = false;
  draft = "";
}

function remove(domain: string) {
  openMenu = null;
  onremove(domain);
}
</script>

<Stack direction="column" align="end" gapCss="var(--space-8)">
  <Stack direction="row" align="center" gapCss="var(--space-8)" wrap>
    {#each domains as domain (domain)}
      <Popover open={openMenu === domain} label={t("surfaces.domains.menu", { domain })} width={180} align="end" onclose={() => { openMenu = null; }}>
        {#snippet trigger()}
          <Button variant="ghost" size="sm" disabled={disabled || adding} onclick={() => { openMenu = openMenu === domain ? null : domain; }}>
            <Text size="xs" mono tone="mu">{domain}</Text>
          </Button>
        {/snippet}
        <Stack direction="column" paddingCss="var(--space-8)">
          <Button variant="ghost" size="sm" disabled={disabled || adding} onclick={() => remove(domain)}>{t("surfaces.domains.remove")}</Button>
        </Stack>
      </Popover>
    {/each}
    {#if !editing}
      <IconButton glyph={Plus} label={t("surfaces.domains.add")} size="sm" glyphSize={13} disabled={disabled || adding} onclick={() => { editing = true; }} />
    {/if}
  </Stack>
  {#if editing}
    <Stack direction="row" align="center" gapCss="var(--space-8)" wrap>
      <TextField label={t("surfaces.domains.pattern")} placeholder={t("surfaces.domains.placeholder")} bind:value={draft} compact mono width="var(--size-200)" />
      <Button variant="outline" size="sm" disabled={!canAdd} onclick={submit}>{adding ? t("surfaces.domains.adding") : t("surfaces.domains.confirm")}</Button>
      <Button variant="ghost" size="sm" onclick={() => { editing = false; draft = ""; }}>{t("surfaces.domains.cancel")}</Button>
    </Stack>
  {/if}
  {#if refusalText !== null}
    <Text size="xs" tone="err">{refusalText}</Text>
  {/if}
  {#if problem !== undefined}
    <Text size="xs" tone="err">{problem}</Text>
  {/if}
</Stack>
