<script lang="ts">
interface Props {
  label: string;
  bars: { height: number; title: string }[];
}

let { label, bars }: Props = $props();
</script>

<div class="bars" role="img" aria-label={label}>
  {#each bars as bar, index (index)}
    <span class="bar" title={bar.title} style:height="{Math.round(bar.height * 100)}%"></span>
  {/each}
</div>

<style>
  .bars {
    display: flex;
    align-items: flex-end;
    gap: 4px;
    height: 56px;
  }

  .bar {
    flex: 1 1 0;
    min-height: 2px;
    border-radius: 2px;
    background: var(--pri);
  }
</style>
