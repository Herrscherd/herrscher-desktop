<script lang="ts">
interface Props {
  label: string;
  placeholder: string;
}

let { label, placeholder }: Props = $props();
</script>

<div class="wrap">
  <input class="field" type="text" disabled {placeholder} aria-label={label} />
</div>

<style>
  .wrap {
    padding: var(--space-8) var(--space-14) var(--space-14);
    flex-shrink: 0;
  }

  .field {
    display: block;
    box-sizing: border-box;
    width: 100%;
    height: 42px;
    padding: 0 var(--space-12);
    border: 0;
    border-radius: 10px;
    background: var(--pop);
    box-shadow: inset 0 0 0 1px var(--line2);
    color: var(--fg);
    font: inherit;
    font-size: var(--fs-13);
    opacity: 0.6;
    outline: none;
  }

  .field::placeholder {
    color: var(--di);
  }
</style>
