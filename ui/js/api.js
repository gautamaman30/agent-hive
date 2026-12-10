export async function fetchJson(url, method = 'GET') {
  const response = await fetch(url, { method, cache: 'no-store', headers: { Accept: 'application/json' } });
  if (!response.ok) {
    const payload = await response.json().catch(() => null);
    throw new Error(payload?.error ?? `Server responded ${response.status}`);
  }
  return response.json();
}

/** The run ID in the location hash; '#main' (the skip link target) means no explicit selection. */
export function requestedId() {
  try {
    const id = decodeURIComponent(location.hash.slice(1));
    return id === 'main' ? '' : id;
  } catch {
    return location.hash.slice(1);
  }
}
