<script lang="ts">
import Kbd from "./Kbd.svelte";
import ListboxOption from "./ListboxOption.svelte";

interface Props {
  id: string;
  active: boolean;
  label: string;
  detail: string;
  keys: string[];
  onchoose: () => void;
  onhover: () => void;
}

let { id, active, label, detail, keys, onchoose, onhover }: Props = $props();
</script>

<ListboxOption {id} selected={false} {active} {onchoose} {onhover}>
  <span class="label">{label}</span>
  {#if detail !== ""}
    <span class="detail">{detail}</span>
  {/if}
  <span class="grow"></span>
  {#each keys as key (key)}
    <Kbd>{key}</Kbd>
  {/each}
</ListboxOption>

<style>
  .label {
    color: var(--tx);
    font-size: 13px;
    white-space: nowrap;
  }

  .detail {
    min-width: 0;
    overflow: hidden;
    color: var(--di);
    font-family: var(--mono);
    font-size: 11.5px;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .grow {
    flex: 1 1 auto;
  }
</style>
