<script lang="ts">
import type { Snippet } from "svelte";

interface Props {
  term: string;
  variant?: "default" | "form" | "row" | "compact" | "flow";
  termWidth?: string | undefined;
  tall?: boolean;
  termTone?: "mu" | "di" | undefined;
  termSize?: string | undefined;
  fid?: string | undefined;
  children: Snippet;
}

let {
  term,
  variant = "default",
  termWidth = undefined,
  tall = false,
  termTone = undefined,
  termSize = undefined,
  fid = undefined,
  children,
}: Props = $props();
</script>

<div
  class="field"
  class:form={variant === "form"}
  class:row={variant === "row"}
  class:compact={variant === "compact"}
  class:flow={variant === "flow"}
  class:tall
  data-fid={fid}
  style:grid-template-columns={termWidth === undefined ? undefined : `${termWidth} minmax(0, 1fr)`}
>
  <dt class="term" style:color={termTone === undefined ? undefined : `var(--${termTone})`} style:font-size={termSize}>{term}</dt>
  <dd class="value">{@render children()}</dd>
</div>

<style>
  .field {
    display: grid;
    grid-template-columns: var(--size-92) 1fr;
    align-items: center;
    gap: var(--space-8);
    min-height: 26px;
  }

  .field.form {
    grid-template-columns: 120px minmax(0, 1fr);
    gap: var(--space-12);
    flex: none;
    min-height: 44px;
    padding: var(--space-6) 0;
  }

  .field.form.tall {
    min-height: 0;
    padding-block: var(--space-8);
  }

  @media (max-width: 560px) {
    .field.form {
      grid-template-columns: minmax(0, 1fr);
      gap: var(--space-6);
    }

    .field.form .value {
      flex-wrap: wrap;
    }
  }

  .field.row {
    grid-template-columns: 120px minmax(0, 1fr);
    gap: var(--space-12);
    min-height: 36px;
  }

  .field.row.tall {
    min-height: 40px;
    padding-block: var(--space-5);
  }

  .field.compact {
    grid-template-columns: var(--size-92) minmax(0, 1fr);
    gap: 0;
    height: 22px;
    min-height: 22px;
    font-size: var(--fs-12);
  }

  .field.compact.tall {
    height: 26px;
    min-height: 26px;
  }

  .field.flow {
    display: flex;
    align-items: center;
    gap: normal;
    min-height: 0;
    font-size: var(--fs-12);
  }

  .field.row:not(:first-child) {
    border-top: 1px solid var(--line);
  }

  .term {
    font-size: var(--fs-12-5);
    color: var(--di);
  }

  .field.row .term {
    color: var(--mu);
  }

  .field.form .term {
    font-size: var(--fs-12);
    color: var(--mu);
  }

  .value {
    margin: 0;
    min-width: 0;
    display: flex;
    align-items: center;
    gap: var(--space-6);
    font-size: var(--fs-12-5);
    color: var(--tx);
  }

  .field.compact .term,
  .field.flow .term {
    font-size: var(--fs-12);
  }

  .field.compact .value,
  .field.flow .value {
    display: block;
    font-size: var(--fs-12);
  }

  .field.flow .term {
    flex: 0 0 var(--size-92);
  }

  .field.flow .value {
    flex: 1 1 auto;
  }

  .field.form.tall .term {
    padding-top: var(--space-6);
  }
</style>
