<script lang="ts">
import Chip from "./Chip.svelte";
import Monogram from "./Monogram.svelte";
import Stack from "./Stack.svelte";

interface Fact {
  label: string;
  value: string;
  mono?: boolean;
}

interface Props {
  letter: string;
  tint: string;
  name: string;
  description: string;
  sharingLabel: string;
  approved: boolean;
  panelTitle: string;
  panelSource: string;
  facts: Fact[];
}

let { letter, tint, name, description, sharingLabel, approved, panelTitle, panelSource, facts }: Props = $props();
</script>

<section class="detail">
  <Stack direction="row" gap={3} align="center">
    <Monogram {letter} size="xl" tone="skill" {tint} />
    <div class="head-title">
      <h3 class="name">{name}</h3>
      {#if description !== ""}
        <p class="desc">{description}</p>
      {/if}
    </div>
    <Chip size="xs" tone={approved ? "ok" : "neutral"} outline={!approved}>{sharingLabel}</Chip>
  </Stack>

  <div class="panel">
    <div class="panel-head">
      <span class="panel-title">{panelTitle}</span>
      <span class="panel-source">{panelSource}</span>
    </div>
    {#each facts as fact (fact.label)}
      <div class="fact">
        <span class="fact-label">{fact.label}</span>
        <span class="fact-value" class:mono={fact.mono}>{fact.value}</span>
      </div>
    {/each}
  </div>
</section>

<style>
  .detail {
    flex: 1 1 320px;
    min-width: 0;
    display: flex;
    flex-direction: column;
    gap: 12px;
    padding-bottom: 20px;
    overflow: hidden;
  }

  .head-title {
    flex: 1 1 auto;
    min-width: 0;
    display: flex;
    flex-direction: column;
  }

  .name {
    margin: 0;
    font-size: 15px;
    font-weight: 600;
    color: var(--fg);
  }

  .desc {
    margin: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    font-size: 12px;
    color: var(--di);
  }

  .panel {
    background: var(--card);
    border: 1px solid var(--line);
    border-radius: 10px;
    overflow: hidden;
  }

  .panel-head {
    height: 38px;
    padding: 0 10px 0 14px;
    border-bottom: 1px solid var(--line);
    display: flex;
    align-items: center;
    gap: 8px;
  }

  .panel-title {
    flex: 1 1 auto;
    font-size: 12.5px;
    font-weight: 500;
    color: var(--fg);
  }

  .panel-source {
    font-size: 11px;
    color: var(--di);
  }

  .fact {
    min-height: 50px;
    padding: 10px 14px;
    display: flex;
    align-items: center;
    gap: 24px;
  }

  .fact + .fact {
    border-top: 1px solid var(--line);
  }

  .fact-label {
    flex: 1 1 auto;
    min-width: 0;
    font-size: 13px;
    font-weight: 500;
    color: var(--fg);
  }

  .fact-value {
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    font-size: 12.5px;
    color: var(--mu);
  }

  .fact-value.mono {
    font-family: var(--mono);
    font-size: 11.5px;
  }
</style>
