import { Cloud, type IconGlyph, Laptop, Server } from "../lib/ui/icons";

interface HostNature {
  local: boolean;
  ephemeral: boolean;
}

export function hostGlyph(host: HostNature | undefined): IconGlyph {
  if (host?.local === true) {
    return Laptop;
  }
  return host?.ephemeral === true ? Cloud : Server;
}
