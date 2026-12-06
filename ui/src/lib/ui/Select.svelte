<script lang="ts">
export interface SelectOption {
  value: string;
  label: string;
}

export interface SelectGroup {
  label: string | null;
  options: SelectOption[];
}

interface Props {
  value?: string;
  label: string;
  groups: SelectGroup[];
  disabled?: boolean;
}

let { value = $bindable(""), label, groups, disabled = false }: Props = $props();
</script>

<select class="select" aria-label={label} {disabled} bind:value>
  {#each groups as group, index (index)}
    {#if group.label === null}
      {#each group.options as option (option.value)}
        <option value={option.value}>{option.label}</option>
      {/each}
    {:else}
      <optgroup label={group.label}>
        {#each group.options as option (option.value)}
          <option value={option.value}>{option.label}</option>
        {/each}
      </optgroup>
    {/if}
  {/each}
</select>

<style>
  .select {
    height: 24px;
    max-width: 180px;
    padding: 0 6px;
    border: 0;
    border-radius: 6px;
    font: 500 12px / 1 var(--font);
    color: var(--tx);
    background: var(--secondary);
    color-scheme: dark;
    cursor: pointer;
  }

  .select:disabled {
    opacity: 0.45;
    cursor: default;
  }

  .select:hover:enabled {
    background: var(--secondary-hover);
  }
</style>
