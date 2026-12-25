export function readDeadline(data, sid, received, roundTrip = 0) {
  if (!sid || data?.sessionId !== sid) throw new Error('Session mismatch');
  const {idleExpiresAt, expiresAt, serverTime, warningBeforeExpirySeconds} = data;
  if (![idleExpiresAt, expiresAt, serverTime, warningBeforeExpirySeconds, received, roundTrip].every(Number.isFinite) || warningBeforeExpirySeconds <= 0 || roundTrip < 0 || Math.min(idleExpiresAt, expiresAt) <= 0) throw new Error('Invalid session response');
  return { deadline: received + Math.min(idleExpiresAt, expiresAt) - serverTime - roundTrip, warning: warningBeforeExpirySeconds * 1000 };
}
export const remaining = (deadline, now) => Math.max(0, Math.ceil((deadline-now)/1000));
export const canTouch = (clock, now, last) => !!clock && clock.deadline-now > clock.warning && now-last >= 60000;
