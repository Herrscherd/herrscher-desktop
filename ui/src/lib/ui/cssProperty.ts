function cssProperty(name: string): string {
  return getComputedStyle(document.documentElement).getPropertyValue(name).trim();
}

export function cssPixels(name: string): number {
  return Number.parseFloat(cssProperty(name));
}

export function cssColor(name: string): string {
  return cssProperty(name);
}
