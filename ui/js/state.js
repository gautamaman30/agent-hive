// Shared mutable state. Other modules read it but cannot reassign the bindings; use the functions below.

export const POLL_MS = 1200;

export const state = {
  runs: [],
  query: '', // set from the search box by initSidebar (browsers may restore typed text on reload)
  filter: 'all',
  selectedId: null,
  rovingId: null,
  detail: null, // { id, version, status }
  loaded: false,
  ui: new Map(), // run id -> { open: Map<key, boolean>, stick: boolean, scrollY: number }
};

export function uiFor(id) {
  let ui = state.ui.get(id);
  if (!ui) state.ui.set(id, ui = { open: new Map(), stick: true, scrollY: 0 });
  return ui;
}

// Disclosure state of the run currently being built. Only set synchronously inside withUi.
let activeUi = null;

export function withUi(ui, build) {
  const previous = activeUi;
  activeUi = ui;
  try { return build(); } finally { activeUi = previous; }
}

/** The remembered open state for a disclosure key, or its default when the user never toggled it. */
export function openState(key, defaultOpen) {
  return activeUi?.open.get(key) ?? defaultOpen;
}
