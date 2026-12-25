import type { Page } from "playwright";

const longestAnimationMs = 10_000;

export async function animationsEnded(
  page: Pick<Page, "evaluate">,
  longestMs = longestAnimationMs,
): Promise<void> {
  const ended = page.evaluate(async () => {
    await Promise.allSettled(document.getAnimations().map((animation) => animation.finished));
  });
  let timer: ReturnType<typeof setTimeout> | undefined;
  const overdue = new Promise<never>((_, reject) => {
    timer = setTimeout(
      () => reject(new Error(`animations toujours en cours après ${longestMs} ms`)),
      longestMs,
    );
  });
  try {
    await Promise.race([ended, overdue]);
  } finally {
    clearTimeout(timer);
  }
}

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
