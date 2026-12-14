<script lang="ts">
import Badge from "./Badge.svelte";
import Icon from "./Icon.svelte";
import { type IconGlyph, LoaderCircle } from "./icons";
import Kbd from "./Kbd.svelte";
import ListboxOption from "./ListboxOption.svelte";

interface Props {
  id: string;
  active: boolean;
  label: string;
  detail: string;
  badge: string | null;
  icon?: IconGlyph | null;
  statusLabel: string | null;
  note: string | null;
  keys: string[];
  onchoose: () => void;
  onhover: () => void;
}

let {
  id,
  active,
  label,
  detail,
  badge,
  icon = null,
  statusLabel,
  note,
  keys,
  onchoose,
  onhover,
}: Props = $props();
</script>

<ListboxOption {id} selected={false} {active} compact {onchoose} {onhover}>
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
    <span class="status">
      <Icon glyph={LoaderCircle} size={12} tone="info" spin />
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
    font-size: 12.5px;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .label {
    color: var(--tx);
  }

  .detail {
    margin-left: 8px;
    color: var(--di);
  }

  .status {
    display: inline-flex;
    flex: none;
    align-items: center;
    gap: 4px;
    color: var(--info);
    font-size: 11px;
  }

  .note {
    flex: none;
    color: var(--di);
    font-size: 11px;
  }
</style>
