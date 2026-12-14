export interface Exclusive {
  held: boolean;
}

export async function exclusively(lock: Exclusive, task: () => Promise<void>): Promise<boolean> {
  if (lock.held) {
    return false;
  }
  lock.held = true;
  try {
    await task();
  } finally {
    lock.held = false;
  }
  return true;
}
