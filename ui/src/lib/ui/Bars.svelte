<script lang="ts">
interface Props {
  label: string;
  bars: { height: number; title: string }[];
  height?: string;
}

let { label, bars, height = "var(--space-56)" }: Props = $props();
</script>

<div class="bars" role="img" aria-label={label} style:height={height}>
  {#each bars as bar, index (index)}
    <span class="bar" title={bar.title} style:height="{Math.round(bar.height * 100)}%"></span>
  {/each}
</div>

<style>
  .bars {
    display: flex;
    align-items: flex-end;
    gap: var(--space-4);
  }

  .bar {
    flex: 1 1 0;
    min-height: 2px;
    border-radius: 2px;
    background: var(--pri);
  }
</style>
