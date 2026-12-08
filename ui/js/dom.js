// DOM primitives. Rule: run-derived text only reaches the DOM through textContent or attribute setters.

import { formatDuration, relativeTime, statusClass, statusLabel } from './format.js';
import { openState } from './state.js';

const SVG_NS = 'http://www.w3.org/2000/svg';
const ICONS = {
  plan: 'M3 4h10M3 8h10M3 12h6',
  implement: 'M6 4L2 8l4 4M10 4l4 4-4 4',
  verify: 'M8 1.5l5.5 2v4c0 3.5-2.5 6-5.5 7-3-1-5.5-3.5-5.5-7v-4z',
  review: 'M1.5 8S4 3.5 8 3.5 14.5 8 14.5 8 12 12.5 8 12.5 1.5 8 1.5 8zM8 6.2a1.8 1.8 0 1 0 0 3.6 1.8 1.8 0 1 0 0-3.6z',
  success: 'M3 8.5l3 3 7-7',
  failure: 'M4 4l8 8M12 4l-8 8',
};

export function element(tag, content, className) {
  const node = document.createElement(tag);
  if (content !== undefined && content !== null) node.textContent = content;
  if (className) node.className = className;
  return node;
}

export function setText(node, text) {
  if (node && node.textContent !== text) node.textContent = text;
}

export function svgElement(tag) {
  return document.createElementNS(SVG_NS, tag);
}

export function icon(name, size = 14) {
  const svg = svgElement('svg');
  svg.setAttribute('viewBox', '0 0 16 16');
  svg.setAttribute('width', size);
  svg.setAttribute('height', size);
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('focusable', 'false');
  const path = svgElement('path');
  path.setAttribute('d', Object.hasOwn(ICONS, name) ? ICONS[name] : ICONS.plan);
  for (const [key, value] of Object.entries({ fill: 'none', stroke: 'currentColor', 'stroke-width': '1.7', 'stroke-linecap': 'round', 'stroke-linejoin': 'round' })) {
    path.setAttribute(key, value);
  }
  svg.append(path);
  return svg;
}

export function hidden(text) {
  return element('span', text, 'visually-hidden');
}

export function glyph(text, className) {
  const node = element('span', text, className);
  node.setAttribute('aria-hidden', 'true');
  return node;
}

export function statusPill(status, large = false) {
  return element('span', statusLabel(status), `badge ${statusClass(status)}${large ? ' large' : ''}`);
}

export function relativeTimeNode(iso, prefix = '') {
  const node = element('time', prefix + relativeTime(iso));
  if (iso) {
    node.dateTime = iso;
    node.title = new Date(iso).toLocaleString();
    node.dataset.relative = iso;
    node.dataset.prefix = prefix;
  }
  return node;
}

/** Elapsed time between two ISO instants; without an end it counts live through tickClocks. */
export function durationNode(start, end) {
  const node = element('span', '—');
  if (!start) return node;
  node.dataset.durationStart = start;
  if (end) node.dataset.durationEnd = end;
  node.textContent = formatDuration((end ? Date.parse(end) : Date.now()) - Date.parse(start));
  return node;
}

// <details> whose open state is remembered per run by a stable key.
export function disclosure(key, summaryContent, body, { className = 'disclosure', defaultOpen = false } = {}) {
  const details = element('details', undefined, className);
  details.dataset.key = key;
  const summary = element('summary');
  summary.dataset.focusKey = key;
  summary.append(...summaryContent);
  details.append(summary, body);
  details.open = openState(key, defaultOpen);
  return details;
}

export function panel(key, title, meta, children, defaultOpen = false) {
  const body = element('div', undefined, 'card-body');
  body.append(...children);
  return disclosure(key, [element('h2', title), element('span', meta ?? '', 'panel-meta')], body,
    { className: 'card panel', defaultOpen });
}

export function outputBlock(text, focusKey, label = 'Command output') {
  const pre = element('pre', text ? text : 'No output', 'output');
  pre.tabIndex = 0;
  pre.dataset.focusKey = focusKey;
  pre.setAttribute('aria-label', label);
  return pre;
}

/* ---------- Keyed reconciliation ---------- */

const signatures = new WeakMap();

// Reuses a child per key, patches or replaces it only when its signature changed,
// and moves nodes only when the order changed. O(n) per call.
// Every child of `container` must be managed here: unkeyed children are removed.
export function reconcile(container, items, { key, sig = item => JSON.stringify(item), build, update }) {
  const existing = new Map();
  for (const child of [...container.children]) {
    if (child.dataset.rkey !== undefined && !existing.has(child.dataset.rkey)) existing.set(child.dataset.rkey, child);
    else child.remove();
  }
  const nodes = items.map(item => {
    const itemKey = key(item);
    const signature = sig(item);
    let node = existing.get(itemKey);
    existing.delete(itemKey);
    if (!node) node = build(item);
    else if (signatures.get(node) !== signature) {
      const next = update ? update(node, item) : build(item);
      if (next !== node) { node.replaceWith(next); node = next; }
    }
    node.dataset.rkey = itemKey;
    signatures.set(node, signature);
    return node;
  });
  for (const stale of existing.values()) stale.remove();
  let cursor = container.firstElementChild;
  for (const node of nodes) {
    if (node === cursor) cursor = node.nextElementSibling;
    else container.insertBefore(node, cursor);
  }
}

// Keeps keyboard focus across DOM updates: the same node if it survived, otherwise its replacement by focus key.
export function preserveFocus(update) {
  const active = document.activeElement;
  const focusKey = active?.dataset?.focusKey;
  update();
  if (!active || active === document.body || document.activeElement === active) return;
  if (active.isConnected) { active.focus({ preventScroll: true }); return; }
  if (focusKey === undefined) return;
  for (const node of document.querySelectorAll('[data-focus-key]')) {
    if (node.dataset.focusKey === focusKey) { node.focus({ preventScroll: true }); return; }
  }
}

export function tickClocks() {
  const now = Date.now();
  for (const node of document.querySelectorAll('[data-relative]')) {
    setText(node, (node.dataset.prefix ?? '') + relativeTime(node.dataset.relative, now));
  }
  for (const node of document.querySelectorAll('[data-duration-start]')) {
    const end = node.dataset.durationEnd ? Date.parse(node.dataset.durationEnd) : now;
    setText(node, formatDuration(end - Date.parse(node.dataset.durationStart)));
  }
}

export function announce(text) {
  setText(document.getElementById('announcer'), text);
}

/** Records every keyed disclosure's current open state, so a rebuild in the same poll cannot lose a toggle. */
export function harvestOpen(root, ui) {
  for (const details of root.querySelectorAll('details[data-key]')) ui.open.set(details.dataset.key, details.open);
}

/* ---------- Scroll preservation ---------- */

// The region (or focused element) nearest the top of the viewport, so updates above it don't shift the page.
export function captureAnchor(root) {
  const active = document.activeElement;
  if (active && active !== document.body && root.contains(active)) return { focused: true, top: active.getBoundingClientRect().top };
  const header = document.querySelector('.topbar')?.getBoundingClientRect().bottom ?? 0;
  for (const node of root.querySelectorAll('[data-rkey]')) {
    const rect = node.getBoundingClientRect();
    if (rect.bottom > header) return { node, key: node.dataset.rkey, parent: node.parentElement, top: rect.top };
  }
  return null;
}

export function restoreAnchor(anchor) {
  if (!anchor) return;
  let node = anchor.focused ? document.activeElement : anchor.node;
  if (!anchor.focused && !node.isConnected) node = [...anchor.parent.children].find(child => child.dataset.rkey === anchor.key);
  if (!node?.isConnected) return;
  const delta = node.getBoundingClientRect().top - anchor.top;
  if (Math.abs(delta) > 1) window.scrollBy(0, delta);
}

// Scrollable blocks (check output, diff, full objective, tables) carry a stable data-focus-key.
// When a changed region is rebuilt, its replacement takes over the old block's scroll offsets.
export function captureInnerScroll(root) {
  const saved = new Map();
  for (const node of root.querySelectorAll('[data-focus-key]')) {
    if (node.scrollTop || node.scrollLeft) saved.set(node.dataset.focusKey, { node, top: node.scrollTop, left: node.scrollLeft });
  }
  return saved;
}

export function restoreInnerScroll(root, saved) {
  if (!saved.size) return;
  for (const node of root.querySelectorAll('[data-focus-key]')) {
    const entry = saved.get(node.dataset.focusKey);
    if (!entry || entry.node === node) continue; // surviving nodes keep their own scroll
    node.scrollTop = entry.top;
    node.scrollLeft = entry.left;
  }
}
