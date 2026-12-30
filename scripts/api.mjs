// Requests to the FRC Events API, retried when the API is slow or briefly down.
//
// The API sometimes hangs for a minute and then fails. Giving up on a request
// sooner and asking again gets past that. Answers that asking again won't
// change (400, 401, 404...) are thrown straight away.

const TIMEOUT = 20_000; // per attempt, including reading the response
const WAITS = [2_000, 5_000, 10_000]; // before the 2nd, 3rd and 4th attempts

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const temporary = (status) => status === 408 || status === 429 || status >= 500;

// Returns the parsed JSON for `path`. Errors for an HTTP status carry it as `status`.
export async function getJson(api, auth, path) {
  for (let attempt = 0; ; attempt++) {
    let error;
    try {
      const res = await fetch(`${api}/${path}`, {
        headers: { Authorization: `Basic ${auth}`, Accept: 'application/json' },
        signal: AbortSignal.timeout(TIMEOUT),
      });
      if (res.ok) return await res.json();
      await res.body?.cancel().catch(() => {});
      error = Object.assign(new Error(`FRC API ${path}: HTTP ${res.status}`), { status: res.status });
    } catch (e) {
      const why = e.name === 'TimeoutError' ? `no answer in ${TIMEOUT / 1000} s` : e.cause?.code ?? e.message;
      error = new Error(`FRC API ${path}: ${why}`, { cause: e });
    }
    if ((error.status && !temporary(error.status)) || attempt >= WAITS.length) throw error;
    console.warn(`${error.message}; trying again in ${WAITS[attempt] / 1000} s`);
    await sleep(WAITS[attempt]);
  }
}
