export type ProtocolError = {
  keyword: string;
  instancePath: string;
};

export type ProtocolValidator<T> = ((data: unknown) => data is T) & {
  errors?: ProtocolError[] | null;
};

const SHAPE_KEYWORDS: ReadonlySet<string> = new Set(["type", "minimum", "maximum"]);

export function shapeErrorsOf(validate: ProtocolValidator<unknown>): ProtocolError[] {
  return (validate.errors ?? []).filter((error) => SHAPE_KEYWORDS.has(error.keyword));
}

export function badFieldsOf(validate: ProtocolValidator<unknown>): string[] {
  const fields = shapeErrorsOf(validate).flatMap((error) => {
    const field = error.instancePath.split("/")[1];
    return field === undefined || field === "" ? [] : [field];
  });
  return [...new Set(fields)];
}
