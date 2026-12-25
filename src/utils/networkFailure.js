export const NETWORK_EVENT = 'sv-protected-network-failure';
export function failureKind(error, online = true) {
  if (error?.code === 'ERR_CANCELED') return null;
  if (!online) return 'offline';
  if (['ECONNABORTED','ETIMEDOUT'].includes(error?.code)) return 'timeout';
  const status = error?.response?.status;
  if (status === 502 || status === 503 || status === 504) return 'unavailable';
  if (status >= 500 && status < 600) return 'server';
  if (!error?.response && (error?.request || error?.code === 'ERR_NETWORK')) return 'connection';
  return null;
}
export function failureMessage(kind) {
  return ({offline:'Reconnect to the internet to verify your session.', timeout:'The request timed out. Retry session verification. Check the result of any interrupted save before submitting again.', unavailable:'A backend service is temporarily unavailable. Retry when the service is restored.', server:'The server encountered an error. Retry session verification.', connection:'Unable to reach the server. Check the network, gateway and HTTPS connection.'})[kind] || 'Your session could not be verified. Please retry.';
}
