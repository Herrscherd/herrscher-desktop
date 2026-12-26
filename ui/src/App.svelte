<script lang="ts">
import { untrack } from "svelte";
import Shell from "./features/Shell.svelte";
import type { FixtureScreen } from "./fixture/screens";
import { detectLanguage } from "./i18n";
import { provideLocale } from "./i18n/context";
import { provideBrandRegistry } from "./model/brandRegistry";
import { firstRunStorage, markFirstRunSeen } from "./model/firstRun";
import { provideFixtureOverlay } from "./model/fixtureOverlay";
import { shortVendorNameOf } from "./model/health";
import { nameSetStorage, pinnedStorageKey, writeNames } from "./model/nameSets";
import { nativeRoute, sessionsRoute, settingsRoute, subagentsRoute } from "./model/registry";
import { Registry } from "./model/registry.svelte";
import { themeAttribute } from "./model/theme";
import { provideVendorNames } from "./model/vendors";
import { Workspace } from "./model/workspace.svelte";
import { type ZoomLevel, zoomStorage } from "./model/zoom";
import { ZoomPreference } from "./model/zoomPreference.svelte";
import { setWebviewZoom } from "./zoom";

interface Props {
  zoomStartup?: Promise<boolean>;
  fixture?: FixtureScreen | null;
  applyZoom?: (level: ZoomLevel) => Promise<boolean>;
}

const { zoomStartup, fixture = null, applyZoom = setWebviewZoom }: Props = $props();

const locale = provideLocale(detectLanguage(navigator.languages));
const workspace = new Workspace(locale.language);
const registry = new Registry(
  locale,
  new ZoomPreference(
    zoomStorage(),
    untrack(() => applyZoom),
    untrack(() => zoomStartup),
  ),
);
provideBrandRegistry(registry);
provideVendorNames(
  (kind) => workspace.health.vendorName(kind),
  (kind) => shortVendorNameOf(workspace.health.snapshot, kind),
);

const initialFixture = untrack(() => fixture);
if (initialFixture !== null) {
  markFirstRunSeen(firstRunStorage());
  writeNames(nameSetStorage(), pinnedStorageKey, new Set(initialFixture.pinned));
  provideFixtureOverlay(initialFixture.overlay ?? {});
  switch (initialFixture.kind) {
    case "session":
      registry.open(sessionsRoute);
      workspace.selectedName = initialFixture.session;
      break;
    case "view":
      registry.open(nativeRoute(initialFixture.view, initialFixture.params));
      if (initialFixture.session !== undefined) {
        workspace.selectedName = initialFixture.session;
      }
      break;
    case "contributed":
      registry.open({ source: "plugin", view: initialFixture.view, params: initialFixture.params });
      break;
    case "subagents":
      registry.open(subagentsRoute(initialFixture.parent, initialFixture.focus, initialFixture.mode));
      break;
    case "section":
      registry.open(settingsRoute(initialFixture.section));
      break;
    default: {
      const unhandled: never = initialFixture;
      void unhandled;
    }
  }
}

$effect(() => {
  workspace.mutedNotices = registry.mutedNotices;
  workspace.turnsOnlyWhenAway = registry.turnsOnlyWhenAway;
  workspace.noticeSound = registry.noticeSound;
});

$effect(() => {
  workspace.windowFocused = document.hasFocus();
  const focused = () => {
    workspace.windowFocused = true;
    workspace.resumeAppFollow();
  };
  const blurred = () => {
    workspace.windowFocused = false;
  };
  const networkBack = () => {
    void workspace.networkBack();
  };
  window.addEventListener("focus", focused);
  window.addEventListener("blur", blurred);
  window.addEventListener("online", networkBack);
  return () => {
    window.removeEventListener("focus", focused);
    window.removeEventListener("blur", blurred);
    window.removeEventListener("online", networkBack);
  };
});

$effect(() => {
  const { density, accent } = registry.profile.appearance;
  document.documentElement.dataset.density = density;
  document.documentElement.dataset.accent = accent;
});

$effect(() => {
  const attribute = themeAttribute(registry.theme);
  if (attribute === null) {
    delete document.documentElement.dataset.theme;
  } else {
    document.documentElement.dataset.theme = attribute;
  }
});
</script>

<Shell {workspace} {registry} />
