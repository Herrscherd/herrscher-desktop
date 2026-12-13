<script lang="ts">
import Badge from "./Badge.svelte";
import Kbd from "./Kbd.svelte";
import ListboxOption from "./ListboxOption.svelte";

interface Props {
  id: string;
  active: boolean;
  label: string;
  detail: string;
  badge: string | null;
  statusLabel: string | null;
  keys: string[];
  onchoose: () => void;
  onhover: () => void;
}

let { id, active, label, detail, badge, statusLabel, keys, onchoose, onhover }: Props = $props();
</script>

<ListboxOption {id} selected={false} {active} compact {onchoose} {onhover}>
  {#if badge !== null}
    <Badge text={badge} size={16} />
  {/if}
  <span class="text">
    <span class="label">{label}</span>
    {#if detail !== ""}
      <span class="detail">{detail}</span>
    {/if}
  </span>
  {#if statusLabel !== null}
    <span class="status">{statusLabel}</span>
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
    flex: none;
    color: var(--info);
    font-size: 11px;
  }
</style>
