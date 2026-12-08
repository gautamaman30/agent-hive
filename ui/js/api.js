export async function fetchJson(url) {
  const response = await fetch(url, { headers: { Accept: 'application/json' } });
  if (!response.ok) throw new Error(`Server responded ${response.status}`);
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
