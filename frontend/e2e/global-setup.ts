import { apiBase } from "./helpers/api";

/**
 * Wakes the free Render API before any test runs (docs/deployment-notes.md). A sleeping
 * instance takes up to a minute to answer; this is a normal request with a long timeout,
 * retried a few times, not a fixed sleep.
 */
export default async function globalSetup(): Promise<void> {
  const url = `${apiBase()}/api/health`;
  let lastError: unknown;
  for (let attempt = 1; attempt <= 4; attempt++) {
    try {
      const res = await fetch(url, { signal: AbortSignal.timeout(60_000) });
      if (res.ok) return;
      lastError = new Error(`${url} answered ${res.status}`);
    } catch (error) {
      lastError = error;
    }
  }
  throw new Error(`The API at ${url} didn't wake up: ${String(lastError)}`);
}
