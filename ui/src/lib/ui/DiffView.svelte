<script lang="ts">
interface Props {
  lines: { kind: "added" | "removed" | "hunk" | "meta" | "context"; text: string }[];
}

let { lines }: Props = $props();
</script>

<div class="diff">
  {#each lines as line, index (index)}
    <span
      class="line"
      class:added={line.kind === "added"}
      class:removed={line.kind === "removed"}
      class:hunk={line.kind === "hunk"}
      class:meta={line.kind === "meta"}
      class:context={line.kind === "context"}
    >{line.text}</span>
  {/each}
</div>

<style>
  .diff {
    flex: 1 1 auto;
    min-height: 0;
    overflow: auto;
    font-family: var(--mono);
    font-size: 11.5px;
    line-height: 1.5;
    color: var(--tx);
  }

  .line {
    display: block;
    white-space: pre;
    padding: 0 8px;
  }

  .added {
    color: var(--ok);
    background: var(--ok-tint);
  }

  .removed {
    color: var(--err);
    background: var(--err-tint);
  }

  .hunk {
    color: var(--mu);
  }

  .meta {
    color: var(--di);
  }

  .context {
    color: var(--tx);
  }
</style>
