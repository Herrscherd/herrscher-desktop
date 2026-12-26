<script lang="ts">
import Icon from "./Icon.svelte";
import { Globe, LockKeyhole } from "./icons";

interface Props {
  label: string;
  address: string;
  secure: boolean;
}

let { label, address, secure }: Props = $props();
</script>

<div class="field">
  <Icon glyph={secure ? LockKeyhole : Globe} size={12} tone="di" {label} />
  <span class="address" title={address}>{address}</span>
</div>

<style>
  .field {
    height: 28px;
    padding: 0 var(--space-10);
    box-sizing: border-box;
    flex: 1 1 auto;
    min-width: 0;
    display: flex;
    align-items: center;
    gap: var(--space-8);
    border-radius: var(--r-sm);
    background: var(--pop);
    box-shadow: inset 0 0 0 1px var(--line2);
  }

  .address {
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    font-family: var(--mono);
    font-size: var(--fs-11-5);
    color: var(--title);
  }
</style>
