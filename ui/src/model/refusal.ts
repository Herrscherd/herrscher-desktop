export interface Refusal<C extends string> {
  code: C;
  detail: string;
}

function isCode<C extends string>(code: unknown, codes: Record<C, true>): code is C {
  return typeof code === "string" && Object.hasOwn(codes, code);
}

export function refusalOf<C extends string>(
  error: unknown,
  codes: Record<C, true>,
  otherwise: C,
): Refusal<C> {
  if (typeof error === "object" && error !== null && "code" in error && "detail" in error) {
    const { code, detail } = error;
    if (isCode(code, codes)) {
      return { code, detail: String(detail) };
    }
  }
  return { code: otherwise, detail: String(error) };
}
