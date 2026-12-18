<script lang="ts">
interface Props {
  label: string;
  accept: string;
  onpick: (file: File) => void;
}

let { label, accept, onpick }: Props = $props();

function onchange(event: Event) {
  const input = event.currentTarget as HTMLInputElement;
  const file = input.files?.[0];
  input.value = "";
  if (file !== undefined) {
    onpick(file);
  }
}
</script>

<label class="file-pick">
  <span class="label">{label}</span>
  <input class="hidden-input" type="file" {accept} aria-label={label} {onchange} />
</label>

<style>
  .file-pick {
    position: relative;
    display: inline-flex;
    align-items: center;
    height: 26px;
    padding: 0 var(--space-10);
    border: 1px solid var(--line2);
    border-radius: var(--r-sm);
    color: var(--tx);
    font-size: var(--fs-12);
    cursor: pointer;
  }
  .file-pick:hover {
    background: var(--hover);
  }
  .file-pick:focus-within {
    outline: 2px solid var(--focus);
    outline-offset: 2px;
  }
  .hidden-input {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    opacity: 0;
    cursor: pointer;
  }
</style>
