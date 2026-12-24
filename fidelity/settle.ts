export function settledAt(samples: readonly string[], required: number): number | undefined {
  let run = 0;
  for (let index = 0; index < samples.length; index += 1) {
    run = index > 0 && samples[index] === samples[index - 1] ? run + 1 : 1;
    if (run >= required) {
      return index;
    }
  }
  return undefined;
}
