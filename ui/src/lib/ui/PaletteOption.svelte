<script lang="ts">
import Badge from "./Badge.svelte";
import Icon from "./Icon.svelte";
import { CircleDashed, type IconGlyph, Shield } from "./icons";
import Kbd from "./Kbd.svelte";
import ListboxOption from "./ListboxOption.svelte";

interface Props {
  id: string;
  index: number;
  label: string;
  detail: string;
  badge: string | null;
  icon?: IconGlyph | null;
  statusLabel: string | null;
  statusTone?: "info" | "warn" | undefined;
  note: string | null;
  keys: string[];
  onchoose: () => void;
}

let {
  id,
  index,
  label,
  detail,
  badge,
  icon = null,
  statusLabel,
  statusTone = "info",
  note,
  keys,
  onchoose,
}: Props = $props();

const statusGlyph = $derived(statusTone === "warn" ? Shield : CircleDashed);
</script>

<ListboxOption {id} {index} selected={false} compact {onchoose}>
  {#if badge !== null}
    <Badge text={badge} size={16} />
  {/if}
  {#if icon !== null}
    <Icon glyph={icon} size={14} tone="mu" />
  {/if}
  <span class="text">
    <span class="label">{label}</span>
    {#if detail !== ""}
      <span class="detail">{detail}</span>
    {/if}
  </span>
  {#if statusLabel !== null}
    <span class="status" data-tone={statusTone}>
      <Icon glyph={statusGlyph} size={12} tone={statusTone} />
      {statusLabel}
    </span>
  {/if}
  {#if note !== null}
    <span class="note">{note}</span>
  {/if}
  {#each keys as key (key)}
    <Kbd>{key}</Kbd>
  {/each}
</ListboxOption>

<style>
  .text {
    flex: 1 1 auto;
    min-width: 0;
    overflow: hidden;
    color: var(--tx);
    font-size: var(--fs-12-5);
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .label {
    color: var(--tx);
  }

  .detail {
    margin-left: var(--space-8);
    color: var(--di);
  }

  .status {
    display: inline-flex;
    flex: none;
    align-items: center;
    gap: var(--space-4);
    color: var(--info);
    font-size: var(--fs-11);
  }

  .status[data-tone="warn"] {
    color: var(--warn);
  }

  .note {
    flex: none;
    color: var(--di);
    font-size: var(--fs-11);
  }
</style>
