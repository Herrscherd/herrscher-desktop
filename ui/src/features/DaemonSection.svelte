<script lang="ts" generics="V">
import type { Snippet } from "svelte";
import type { MessageKey } from "../i18n";
import { useLocale } from "../i18n/context";
import { DashedNote, Notice, Stack, Text } from "../lib/ui";
import { type DaemonResource, sectionState } from "../model/daemonResource.svelte";
import { failureDetail, failureLead } from "../model/failure";

interface Props {
  resource: DaemonResource<V>;
  loadingKey?: MessageKey;
  loading?: Snippet;
  offlineKey?: MessageKey;
  offline?: Snippet;
  staleKey?: MessageKey;
  emptyKey?: MessageKey | undefined;
  isEmpty?: ((value: V) => boolean) | undefined;
  emptyReplacesContent?: boolean;
  paddingCss?: string;
  lineSize?: "base" | "xs" | "sm";
  content: Snippet<[V]>;
}

let {
  resource,
  loadingKey,
  loading,
  offlineKey,
  offline,
  staleKey,
  emptyKey,
  isEmpty,
  emptyReplacesContent = false,
  paddingCss,
  lineSize = "base",
  content,
}: Props = $props();

const { t } = useLocale();
const value = $derived(resource.value);
const failure = $derived(resource.failure);
const view = $derived(sectionState(resource.online, value, failure));
const stale = $derived(resource.stale);
const staleLead = $derived(stale && staleKey !== undefined ? t(staleKey) : null);
</script>

{#snippet framed(body: Snippet)}
  {#if paddingCss !== undefined}
    <Stack {paddingCss}>{@render body()}</Stack>
  {:else}
    {@render body()}
  {/if}
{/snippet}

{#snippet line(key: MessageKey)}
  {#snippet text()}
    <Text tone="di" size={lineSize}>{t(key)}</Text>
  {/snippet}
  {@render framed(text)}
{/snippet}

{#snippet emptyNote()}
  {#if emptyKey !== undefined}
    <DashedNote>{t(emptyKey)}</DashedNote>
  {/if}
{/snippet}

{#snippet staleNotice()}
  {#if staleLead !== null}
    <Notice lead={staleLead} />
  {/if}
{/snippet}

{#snippet failureNotice()}
  {#if failure !== null}
    <Notice lead={failureLead(failure, t)} detail={failureDetail(failure, t)} />
  {/if}
{/snippet}

{#if staleLead !== null}
  {@render framed(staleNotice)}
{/if}
{#if failure !== null}
  {@render framed(failureNotice)}
{/if}
{#if value !== null}
  {#if !(emptyReplacesContent && isEmpty?.(value))}
    {@render content(value)}
  {/if}
  {#if emptyKey !== undefined && isEmpty?.(value)}
    {@render framed(emptyNote)}
  {/if}
{:else if view === "loading"}
  {#if loading !== undefined}
    {@render loading()}
  {:else if loadingKey !== undefined}
    {@render line(loadingKey)}
  {/if}
{:else if view === "offline"}
  {#if offline !== undefined}
    {@render offline()}
  {:else if offlineKey !== undefined}
    {@render line(offlineKey)}
  {/if}
{/if}
