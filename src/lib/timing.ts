/** TEMPORARY: logs how long a step takes, so slow screens can be found in the server logs. */
export async function timed<T>(label: string, p: PromiseLike<T>): Promise<T> {
  const t = Date.now();
  try { return await p; } finally { console.log(`[timing] ${label} ${Date.now() - t}ms`); }
}
