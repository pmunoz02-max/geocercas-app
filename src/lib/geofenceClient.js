// Wire mechanics shared by compatible API adapters. Authentication remains explicit per model.
// No alternate endpoint/source, retries, UUID conversion or completed-result cache.
export function createGeofenceRequest({version, getAccessToken}) {
  return async function requestJson(url, {method = 'GET', body = null, headers = {}} = {}) {
    const accessToken = getAccessToken ? await getAccessToken() : null;
    const res = await fetch(url, {
      method,
      headers: {'Content-Type': 'application/json', 'X-Api-Version': version,
        ...(getAccessToken ? {Authorization: 'Bearer ' + accessToken} : {}), ...headers},
      credentials: 'include', body: body ? JSON.stringify(body) : null
    });
    const text = await res.text();
    let data = null;
    try { data = text ? JSON.parse(text) : null; } catch { /* Preserve existing API adapter result contract. */ }
    if (!res.ok || (data && data.ok === false)) {
      const error = new Error(data?.error || 'HTTP ' + res.status);
      error.status = res.status;
      error.code = data?.code ?? data?.error;
      error.outcome = data?.outcome;
      error.automatic_retry = false;
      error.payload = data || {ok: false, error: 'HTTP ' + res.status, details: text};
      throw error;
    }
    return data;
  };
}
export function stripGeofenceServerFields(object, fields) {
  if (!object || typeof object !== 'object') return object;
  const copy = Array.isArray(object) ? [...object] : {...object};
  for (const key of Object.keys(copy)) if (fields.has(key)) delete copy[key];
  return copy;
}
