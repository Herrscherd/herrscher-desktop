<script lang="ts">
import { useLocale } from "../i18n/context";
import { AddressField, ArrowLeft, ArrowRight, Button, DrivenNote, EmptyState, Globe, IconButton, type IconGlyph, PageFrame, RotateCw, ScanEye, Stack } from "../lib/ui";
import { type BrowserAction, type BrowserSurface, isSecureAddress, shownAddress } from "../model/sessionSurfaces";

interface Props {
  browser: BrowserSurface;
  docked: boolean;
  busy: boolean;
  onaction: (action: BrowserAction) => void;
}

let { browser, docked, busy, onaction }: Props = $props();

const { t } = useLocale();
const drivingText = $derived(
  browser.gesture === null
    ? t("surfacePanel.driving")
    : t(`surfacePanel.driving.${browser.gesture.gesture}`, { target: browser.gesture.target }),
);

function isBlocked(action: BrowserAction): boolean {
  return busy || !browser.actions.includes(action);
}
</script>

{#snippet control(action: Exclude<BrowserAction, "release">, glyph: IconGlyph, glyphSize?: 14)}
  <IconButton {glyph} {glyphSize} label={t(`surfacePanel.${action}`)} size="sm" disabled={isBlocked(action)} onclick={() => onaction(action)} />
{/snippet}

<Stack direction="row" gap={2} align="center" underlined height="var(--size-40)" paddingCss="0 var(--space-10)">
  {@render control("back", ArrowLeft, 14)}
  {@render control("forward", ArrowRight, 14)}
  {@render control("reload", RotateCw)}
  <AddressField label={t("surfacePanel.address")} address={shownAddress(browser.url)} secure={isSecureAddress(browser.url)} />
  {@render control("inspect", ScanEye, 14)}
</Stack>
{#if browser.driven}
  <DrivenNote text={drivingText}>
    <Button variant="ghost" size="sm" disabled={isBlocked("release")} onclick={() => onaction("release")}>{t("surfacePanel.release")}</Button>
  </DrivenNote>
{/if}
{#if browser.frame === null}
  <EmptyState glyph={Globe} title={t("surfacePanel.noFrame")} />
{:else}
  <PageFrame source={browser.frame} label={t("surfacePanel.page")} {docked} />
{/if}
