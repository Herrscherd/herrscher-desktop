export type Hue = "rose" | "amber" | "teal" | "fuchsia";

export const hues = ["rose", "amber", "teal", "fuchsia"] as const satisfies readonly Hue[];
