<script lang="ts">
import Icon from "./Icon.svelte";
import type { IconGlyph } from "./icons";

interface Props {
  glyph: IconGlyph;
  title: string;
  description: string;
}

let { glyph, title, description }: Props = $props();
</script>

<header class="head">
  <span class="mark"><Icon {glyph} size={24} strokeWidth={2} /></span>
  <h2 class="title">{title}</h2>
  <p class="desc">{description}</p>
</header>

<style>
  .head {
    flex: none;
    margin-bottom: var(--space-6);
    padding: var(--space-18) 0 var(--space-10);
    border-bottom: 1px solid var(--line);
  }

  .mark {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 44px;
    height: 44px;
    border-radius: 50%;
    background: var(--chip);
    color: var(--lbl);
  }

  .title {
    margin: var(--space-10) 0 0;
    color: var(--fg);
    font-size: var(--fs-20);
    font-weight: 600;
  }

  .desc {
    margin: var(--space-2) 0 0;
    color: var(--mu);
    font-size: var(--fs-13);
  }
</style>
