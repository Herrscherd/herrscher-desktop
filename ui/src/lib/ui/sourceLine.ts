export interface SourceSpan {
  kind: "plain" | "title" | "heading" | "mark" | "alert";
  text: string;
}

export type SourceLine = readonly SourceSpan[];
