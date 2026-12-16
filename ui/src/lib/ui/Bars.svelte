<script lang="ts">
interface Props {
  label: string;
  bars: { height: number; title: string }[];
  height?: number;
}

let { label, bars, height = 56 }: Props = $props();
</script>

<div class="bars" role="img" aria-label={label} style:height="{height}px">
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
