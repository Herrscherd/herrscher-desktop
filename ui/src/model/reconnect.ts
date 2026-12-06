const retryDelays = [2000, 4000, 8000, 16000] as const;

const longestRetryDelay = 30000;

export function retryDelay(attempt: number): number {
  const index = Math.max(0, Math.floor(attempt));
  return retryDelays[index] ?? longestRetryDelay;
}

export const startPolls = 10;

export const startPollInterval = 1000;
