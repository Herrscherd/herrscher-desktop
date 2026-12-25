export const hues = ["violet", "teal", "rose", "amber", "fuchsia"] as const;

export type Hue = (typeof hues)[number];
