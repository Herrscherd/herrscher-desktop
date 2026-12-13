<script lang="ts">
import type { Snippet } from "svelte";

interface Props {
  term: string;
  variant?: "default" | "form";
  children: Snippet;
}

let { term, variant = "default", children }: Props = $props();
</script>

<div class="field" class:form={variant === "form"}>
  <dt class="term">{term}</dt>
  <dd class="value">{@render children()}</dd>
</div>

<style>
  .field {
    display: grid;
    grid-template-columns: 92px 1fr;
    align-items: center;
    gap: 8px;
    min-height: 26px;
  }

  .field.form {
    grid-template-columns: 120px 1fr;
    gap: 12px;
    min-height: 44px;
    padding: 6px 0;
  }

  .term {
    font-size: 12.5px;
    color: var(--di);
  }

  .field.form .term {
    font-size: 12px;
    color: var(--mu);
  }

  .value {
    margin: 0;
    min-width: 0;
    display: flex;
    align-items: center;
    gap: 6px;
    font-size: 12.5px;
    color: var(--tx);
  }
</style>
