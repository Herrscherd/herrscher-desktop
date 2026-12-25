<script lang="ts">
import { onDestroy } from "svelte";
import { useLocale } from "../i18n/context";
import { IconButton, Mic } from "../lib/ui";
import { type Dictation, dictatedText, dictationOf } from "../model/dictation";

interface Props {
  disabled: boolean;
  ontext: (spoken: string) => void;
}

let { disabled, ontext }: Props = $props();

const { language, t } = useLocale();
const Recognition = dictationOf(globalThis as Parameters<typeof dictationOf>[0]);
let current = $state.raw<Dictation | null>(null);
let refused = $state(false);
const label = $derived(
  refused ? t("composer.dictateRefused") : current === null ? t("composer.dictate") : t("composer.dictateStop"),
);

function stop() {
  current?.abort();
  current = null;
}

function start() {
  if (Recognition === null) {
    return;
  }
  const dictation = new Recognition();
  dictation.lang = language;
  dictation.continuous = true;
  dictation.interimResults = false;
  dictation.onresult = (event) => ontext(dictatedText(event));
  dictation.onend = () => {
    current = null;
  };
  dictation.onerror = ({ error }) => {
    refused = error !== "aborted" && error !== "no-speech";
  };
  refused = false;
  current = dictation;
  dictation.start();
}

onDestroy(stop);
</script>

{#if Recognition !== null}
  <IconButton glyph={Mic} {label} {disabled} active={current !== null} onclick={() => (current === null ? start() : stop())} />
{/if}
