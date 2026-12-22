import { isPlainSvg } from "./svgPlain";

export const nativeIconNames = [
  "message-square",
  "file-pen",
  "layout-grid",
  "bot",
  "compass",
  "settings",
  "palette",
  "circle",
  "shield",
  "server",
  "plug",
  "lock",
  "git-branch",
  "folder-git",
  "brain",
  "wrench",
  "user",
  "users",
  "terminal",
  "search",
  "bell",
  "pin",
  "archive",
  "monitor",
  "sun",
  "moon",
  "blocks",
  "code-xml",
  "git-pull-request",
  "hard-drive",
  "images",
  "mail",
  "message-square-text",
  "shapes",
] as const;

export type NativeIconName = (typeof nativeIconNames)[number];

export type IconRef = { kind: "native"; name: NativeIconName } | { kind: "svg"; svg: string };

export const neutralIcon: NativeIconName = "circle";

export function isNativeIcon(name: string): name is NativeIconName {
  return (nativeIconNames as readonly string[]).includes(name);
}

export function resolveIcon(name: string, pluginIcons: Record<string, string>): IconRef {
  const svg = pluginIcons[name];
  if (name.endsWith(".svg") && svg !== undefined && isPlainSvg(svg)) {
    return { kind: "svg", svg };
  }
  if (name.startsWith("<") && isPlainSvg(name)) {
    return { kind: "svg", svg: name };
  }
  if (isNativeIcon(name)) {
    return { kind: "native", name };
  }
  return { kind: "native", name: neutralIcon };
}
