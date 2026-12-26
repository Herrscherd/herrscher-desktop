import discordMark from "./brands/discord.svg?raw";
import gmailMark from "./brands/gmail.svg?raw";
import googleCalendarMark from "./brands/googlecalendar.svg?raw";
import linearMark from "./brands/linear.svg?raw";
import notionMark from "./brands/notion.svg?raw";
import { galleryBundles } from "./gallery";

interface DemoApp {
  kind: string;
  description: string;
  brand?: string;
}

interface AvailableApp extends DemoApp {
  label: string;
  icon?: string;
  order: number;
}

const installedApps: readonly DemoApp[] = [
  { kind: "mail", description: "Gmail et VSK Mail, triés par l’agent", brand: gmailMark },
  { kind: "artifacts", description: "Pages, documents et maquettes de claude.ai" },
  {
    kind: "calendar",
    description: "Google Agenda, lu par l’agent pour planifier",
    brand: googleCalendarMark,
  },
];

const globeIcon = [
  '<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none"',
  ' stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round">',
  '<circle cx="12" cy="12" r="10"/><path d="M12 2a14.5 14.5 0 0 0 0 20 14.5 14.5 0 0 0 0-20"/>',
  '<path d="M2 12h20"/></svg>',
].join("");

const availableApps: readonly AvailableApp[] = [
  {
    kind: "linear",
    label: "Linear",
    description: "Issues et cycles, une session par issue",
    brand: linearMark,
    order: 60,
  },
  {
    kind: "notion",
    label: "Notion",
    description: "Pages et bases, en lecture pour l’agent",
    brand: notionMark,
    order: 70,
  },
  {
    kind: "discord",
    label: "Discord",
    description: "Les salons suivis, hors des sessions",
    brand: discordMark,
    order: 80,
  },
  {
    kind: "browser",
    label: "Navigateur",
    description: "Un onglet permanent, sans session",
    icon: globeIcon,
    order: 90,
  },
];

export const hiddenAppIds = availableApps.map(({ kind }) => kind);

function railIconOf({ icon, brand = "" }: AvailableApp): string {
  return icon ?? brand.replace(/<title>.*<\/title>/, "");
}

const brandFile = "brand.svg";
const railFile = "rail.svg";

const describedBundles = galleryBundles.map((bundle) => {
  const app = installedApps.find(({ kind }) => kind === bundle.kind);
  if (app === undefined) {
    return bundle;
  }
  return {
    ...bundle,
    declaration: {
      ...bundle.declaration,
      ...(app.brand === undefined ? {} : { brand: brandFile }),
      rail: bundle.declaration.rail.map((item) => ({ ...item, description: app.description })),
    },
    icons: { ...bundle.icons, ...(app.brand === undefined ? {} : { [brandFile]: app.brand }) },
  };
});

function bundleOf(app: AvailableApp) {
  const { kind, label, description, brand, order } = app;
  return {
    kind,
    declaration: {
      brand: brand === undefined ? "" : brandFile,
      rail: [{ id: kind, label, description, icon: railFile, order, opens: kind }],
      views: [{ id: kind, title: label, params: [], root: { type: "text", title: label } }],
      settings: [],
      panels: [],
      menus: [],
      palette: [],
      status: [],
      notices: [],
      widgets: [],
    },
    icons: { [railFile]: railIconOf(app), ...(brand === undefined ? {} : { [brandFile]: brand }) },
  };
}

export const pickerBundles = [...describedBundles, ...availableApps.map(bundleOf)];
