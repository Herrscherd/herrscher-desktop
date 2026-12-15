<script lang="ts">
import type { Snippet } from "svelte";
import "./layout.css";

interface Props {
  gapCss?: string;
  paddingCss?: string;
  metaIndentCss?: string;
  divided?: boolean;
  lead: Snippet;
  meta: Snippet;
  trail: Snippet;
}

let {
  gapCss = "12px",
  paddingCss = "8px 14px",
  metaIndentCss = "0px",
  divided = false,
  lead,
  meta,
  trail,
}: Props = $props();
</script>

<div class="ui-narrow">
  <div
    class="ui-meta-below"
    class:ui-divided={divided}
    style:--ui-gap={gapCss}
    style:--ui-padding={paddingCss}
    style:--ui-indent={metaIndentCss}
  >
    <div class="ui-lead">{@render lead()}</div>
    <div class="ui-meta">{@render meta()}</div>
    <div class="ui-trail">{@render trail()}</div>
  </div>
</div>
