<script lang="ts">
interface Bar {
  height: number;
  title: string;
  colour?: string | undefined;
}

interface Props {
  label: string;
  bars: Bar[];
  height?: string;
}

let { label, bars, height = "var(--space-56)" }: Props = $props();
</script>

<div class="bars" role="img" aria-label={label} style:height={height}>
  {#each bars as bar, index (index)}
    <span class="bar" title={bar.title} style:height="{bar.height * 100}%" style:background={bar.colour}></span>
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
    border-radius: 3px 3px 0 0;
    background: var(--line2);
  }
</style>
