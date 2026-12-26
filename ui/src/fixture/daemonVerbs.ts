export function verb(path: readonly string[], help: string, params: object[] = []) {
  return { path, help, params };
}

export function verbParam(name: string, help: string, required: boolean, valueRequired = required) {
  return { Name: name, Help: help, Required: required, ValueRequired: valueRequired };
}
