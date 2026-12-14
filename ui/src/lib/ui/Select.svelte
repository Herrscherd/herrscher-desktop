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
  framed?: boolean;
  width?: string | undefined;
  leading?: "default" | "body";
}

let { value = $bindable(""), label, groups, disabled = false, framed = false, width, leading = "default" }: Props = $props();
</script>

<select class="select" class:framed style:width {disabled} aria-label={label} data-leading={leading === "body" ? leading : undefined} bind:value>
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

  .select.framed {
    height: 28px;
    max-width: none;
    flex: none;
    padding: 0 9px;
    border-radius: 7px;
    font: 400 12.5px / 1 var(--font);
    background: var(--field-fill);
    box-shadow: inset 0 0 0 1px var(--input);
  }

  .select.framed:hover:enabled {
    background: var(--field-fill);
  }

  .select.framed[data-leading="body"] {
    line-height: 1.45;
  }
</style>
