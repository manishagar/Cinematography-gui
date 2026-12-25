// One flight per session in this document; Web Locks serialize same-origin tabs.
export function createRefreshCoordinator({readToken, sessionId, lock, request, accept}) {
  const flights = new Map();
  return function refresh(expected = readToken()) {
    const sid = sessionId(expected);
    const current = readToken();
    if (!sid || sessionId(current) !== sid) return Promise.reject(new Error('Session changed'));
    if (flights.has(sid)) return flights.get(sid);
    if (current !== expected) return Promise.resolve(null);
    if (!lock) return Promise.reject(new Error('Secure browser locking unavailable; sign in again using a supported browser.'));
    const run = async () => {
      const before = readToken();
      if (sessionId(before) !== sid) throw new Error('Session changed');
      if (before !== expected) return null;
      const result = await request(sid);
      if (readToken() !== before || sessionId(result?.token) !== sid || result.sessionId !== sid) {
        throw new Error('Session changed or invalid refresh response');
      }
      accept(result, before);
      return result;
    };
    const promise = Promise.resolve().then(() => lock('sv-refresh-' + sid, run)).finally(() => {
      if (flights.get(sid) === promise) flights.delete(sid);
    });
    flights.set(sid, promise);
    return promise;
  };
}
