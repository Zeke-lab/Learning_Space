export const CHAPTER_CONCURRENCY = 2;

// Stop admitting new work after a failure, but let requests already in flight
// finish so their chapters can still be saved before the batch becomes idle.
export async function runChapterQueue<T>(
  items: readonly T[],
  write: (item: T) => Promise<boolean>,
  onSettled: (count: number) => void,
): Promise<boolean> {
  let next = 0;
  let settled = 0;
  let failed = false;

  async function worker() {
    while (!failed && next < items.length) {
      const item = items[next++];
      let succeeded = false;
      try {
        succeeded = await write(item);
      } catch {
        // Drain the other worker even if a caller throws unexpectedly.
      }
      if (!succeeded) failed = true;
      onSettled(++settled);
    }
  }

  await Promise.all(Array.from({ length: Math.min(CHAPTER_CONCURRENCY, items.length) }, worker));
  return !failed;
}

export const CHAPTER_REPAIR_ROUNDS = 5;

function retryDelay(ms: number, signal?: AbortSignal) {
  return new Promise<void>(resolve => {
    const done = () => { clearTimeout(timer); signal?.removeEventListener("abort", done); resolve(); };
    const timer = setTimeout(done, ms);
    signal?.addEventListener("abort", done, { once: true });
    if (signal?.aborted) done();
  });
}

// Finish every chapter in a pass, then inspect the actual accepted/saved content.
// Unlike the legacy queue, an individual failure does not strand queued chapters.
export async function repairMissingChapters<T>(
  missing: () => Promise<readonly T[]>,
  write: (item: T) => Promise<boolean>,
  options: {
    signal?: AbortSignal;
    onRound?: (round: number, total: number) => void;
    onSettled?: (count: number) => void;
    wait?: (ms: number, signal?: AbortSignal) => Promise<void>;
    maxRounds?: number;
  } = {},
): Promise<{ complete: boolean; cancelled: boolean; missing: readonly T[] }> {
  const { signal } = options;
  let remaining: readonly T[] = [];
  const rounds = Math.max(1, Math.min(CHAPTER_REPAIR_ROUNDS, options.maxRounds ?? CHAPTER_REPAIR_ROUNDS));
  for (let round = 1; round <= rounds && !signal?.aborted; round++) {
    remaining = await missing();
    if (!remaining.length) return { complete: true, cancelled: false, missing: [] };
    if (signal?.aborted) break;
    if (round > 1) await (options.wait ?? retryDelay)(Math.min(30000, 2000 * 2 ** (round - 2)), signal);
    if (signal?.aborted) break;
    options.onRound?.(round, remaining.length);
    let next = 0, settled = 0;
    async function worker() {
      while (!signal?.aborted && next < remaining.length) {
        const item = remaining[next++];
        try { await write(item); } catch { /* Recheck actual content after draining both workers. */ }
        options.onSettled?.(++settled);
      }
    }
    await Promise.all(Array.from({ length: Math.min(CHAPTER_CONCURRENCY, remaining.length) }, worker));
  }
  // No success message before the final verification; storage errors propagate.
  remaining = await missing();
  return { complete: remaining.length === 0, cancelled: Boolean(signal?.aborted), missing: remaining };
}
