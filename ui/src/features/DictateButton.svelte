<script lang="ts">
import { useLocale } from "../i18n/context";
import { IconButton, Mic } from "../lib/ui";
import type { Dictation } from "../model/dictation.svelte";

interface Props {
  dictation: Dictation;
  disabled: boolean;
  onheard: (phrase: string) => void;
}

let { dictation, disabled, onheard }: Props = $props();

const { language, t } = useLocale();
</script>

<IconButton
  glyph={Mic}
  label={dictation.listening ? t("composer.dictate.stop") : t("composer.dictate")}
  active={dictation.listening}
  disabled={disabled && !dictation.listening}
  onclick={() => dictation.toggle(language, onheard)}
/>
