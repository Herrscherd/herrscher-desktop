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
    padding: 8px 14px 14px;
    flex-shrink: 0;
  }

  .field {
    display: block;
    box-sizing: border-box;
    width: 100%;
    height: 42px;
    padding: 0 12px;
    border: 0;
    border-radius: 10px;
    background: var(--pop);
    box-shadow: inset 0 0 0 1px var(--line2);
    color: var(--fg);
    font: inherit;
    font-size: 13px;
    opacity: 0.6;
    outline: none;
  }

  .field::placeholder {
    color: var(--di);
  }
</style>
