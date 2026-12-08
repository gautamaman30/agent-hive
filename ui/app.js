// Agent Hive dashboard. Vanilla JS, no dependencies.
// Rule: run-derived text only reaches the DOM through textContent or attribute setters.

const $ = id => document.getElementById(id);
const view = $('view');
const main = $('main');
const runList = $('runs');
const runsEmpty = $('runs-empty');
const runCount = $('run-count');
const banner = $('banner');
const announcer = $('announcer');
const search = $('search');
const filters = $('filters');
const sidebar = $('sidebar');
const sidebarToggle = $('sidebar-toggle');
const backdrop = $('backdrop');

const POLL_MS = 1200;
const STAGES = [['plan', 'Plan'], ['implement', 'Implement'], ['verify', 'Verify'], ['review', 'Review']];
const STATUS_LABELS = { queued: 'Queued', running: 'Running', completed: 'Completed', blocked: 'Blocked', interrupted: 'Interrupted' };
const ROLE_NAMES = { plan: 'Planner', implement: 'Implementation engineer', review: 'Reviewer' };
const MAX_DIFF_LINES = 5000;
const SVG_NS = 'http://www.w3.org/2000/svg';
const ICONS = {
  plan: 'M3 4h10M3 8h10M3 12h6',
  implement: 'M6 4L2 8l4 4M10 4l4 4-4 4',
  verify: 'M8 1.5l5.5 2v4c0 3.5-2.5 6-5.5 7-3-1-5.5-3.5-5.5-7v-4z',
  review: 'M1.5 8S4 3.5 8 3.5 14.5 8 14.5 8 12 12.5 8 12.5 1.5 8 1.5 8zM8 6.2a1.8 1.8 0 1 0 0 3.6 1.8 1.8 0 1 0 0-3.6z',
  success: 'M3 8.5l3 3 7-7',
  failure: 'M4 4l8 8M12 4l-8 8',
};

const state = {
  runs: [],
  query: search.value, // browsers may restore typed text on reload
  filter: 'all',
  selectedId: null,
  rovingId: null,
  detail: null, // { id, version, status }
  loaded: false,
  ui: new Map(), // run id -> { open: Map<key, boolean>, stick: boolean, scrollY: number }
};
let activeUi = null; // disclosure state of the run currently being built

/* ---------- Pure helpers ---------- */

function relativeTime(iso, now = Date.now()) {
  const time = Date.parse(iso);
  if (!Number.isFinite(time)) return '—';
  const seconds = Math.round((now - time) / 1000);
  if (seconds < 45) return 'just now';
  const minutes = Math.round(seconds / 60);
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.round(hours / 24);
  if (days < 30) return `${days}d ago`;
  return new Date(time).toLocaleDateString();
}

function formatDuration(ms) {
  if (!Number.isFinite(ms) || ms < 0) return '—';
  const seconds = Math.floor(ms / 1000);
  if (seconds < 60) return `${seconds}s`;
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes}m ${seconds % 60}s`;
  const hours = Math.floor(minutes / 60);
  return `${hours}h ${minutes % 60}m`;
}

function basename(path) {
  return String(path ?? '').split(/[\\/]+/).filter(Boolean).at(-1) ?? '';
}

function providerLabel(provider) {
  return provider === 'codex' ? 'Codex' : provider === 'claude' ? 'Claude Code' : String(provider ?? 'Unknown agent');
}

const statusClass = status => Object.hasOwn(STATUS_LABELS, status) ? status : 'queued';
const statusLabel = status => Object.hasOwn(STATUS_LABELS, status) ? STATUS_LABELS[status] : String(status ?? 'Unknown');
const commandText = command => Array.isArray(command) ? command.join(' ') : String(command ?? '');
const passed = result => result?.code === 0;

function stageState(run, stage) {
  const order = STAGES.map(([key]) => key);
  const current = Math.max(order.indexOf(run.stage), 0);
  const index = order.indexOf(stage);
  if (run.status === 'completed' || index < current) return 'done';
  if (index > current) return 'pending';
  return run.status === 'blocked' || run.status === 'interrupted' ? 'failed' : 'current';
}

// Failed checks first; the sort is stable and keeps the original index for keys.
function sortChecks(results) {
  return results.map((result, index) => ({ result, index }))
    .sort((a, b) => Number(passed(a.result)) - Number(passed(b.result)));
}

function parseDiffLines(text) {
  return String(text ?? '').split('\n').map(line => {
    let kind = 'context';
    if (line.startsWith('diff --git') || line.startsWith('+++ ') || line.startsWith('--- ') ||
      line.startsWith('index ') || line === '+++' || line === '---') kind = 'meta';
    else if (line.startsWith('@@')) kind = 'hunk';
    else if (line.startsWith('+')) kind = 'add';
    else if (line.startsWith('-')) kind = 'del';
    return { line, kind };
  });
}

function diffFiles(lines) {
  const files = [];
  let file = null;
  for (const { line, kind } of lines) {
    if (line.startsWith('diff --git')) {
      file = { name: / b\/(.+)$/.exec(line)?.[1] ?? line.slice(11), add: 0, del: 0 };
      files.push(file);
    } else if (file && kind === 'add') file.add++;
    else if (file && kind === 'del') file.del++;
  }
  return files;
}

// Suffix repeated names (#2, #3, …) so keys stay unique.
function uniqueKeys(names) {
  const seen = new Map();
  return names.map(name => {
    const count = (seen.get(name) ?? 0) + 1;
    seen.set(name, count);
    return count === 1 ? name : `${name}#${count}`;
  });
}

function shortName(assignment) {
  const colon = assignment.indexOf(':');
  const name = colon > 0 && colon <= 60 ? assignment.slice(0, colon) : assignment;
  return name.length > 70 ? name.slice(0, 67) + '…' : name;
}

/* ---------- DOM primitives ---------- */

function element(tag, content, className) {
  const node = document.createElement(tag);
  if (content !== undefined && content !== null) node.textContent = content;
  if (className) node.className = className;
  return node;
}

function setText(node, text) {
  if (node.textContent !== text) node.textContent = text;
}

function icon(name, size = 14) {
  const svg = document.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('viewBox', '0 0 16 16');
  svg.setAttribute('width', size);
  svg.setAttribute('height', size);
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('focusable', 'false');
  const path = document.createElementNS(SVG_NS, 'path');
  path.setAttribute('d', Object.hasOwn(ICONS, name) ? ICONS[name] : ICONS.plan);
  for (const [key, value] of Object.entries({ fill: 'none', stroke: 'currentColor', 'stroke-width': '1.7', 'stroke-linecap': 'round', 'stroke-linejoin': 'round' })) {
    path.setAttribute(key, value);
  }
  svg.append(path);
  return svg;
}

function hidden(text) {
  return element('span', text, 'visually-hidden');
}

function glyph(text, className) {
  const node = element('span', text, className);
  node.setAttribute('aria-hidden', 'true');
  return node;
}

function relativeTimeNode(iso, prefix = '') {
  const node = element('time', prefix + relativeTime(iso));
  if (iso) {
    node.dateTime = iso;
    node.title = new Date(iso).toLocaleString();
    node.dataset.relative = iso;
    node.dataset.prefix = prefix;
  }
  return node;
}

// <details> whose open state is remembered per run by a stable key.
function disclosure(key, summaryContent, body, { className = 'disclosure', defaultOpen = false } = {}) {
  const details = element('details', undefined, className);
  details.dataset.key = key;
  const summary = element('summary');
  summary.dataset.focusKey = key;
  summary.append(...summaryContent);
  details.append(summary, body);
  details.open = activeUi?.open.get(key) ?? defaultOpen;
  return details;
}

function panel(key, title, meta, children, defaultOpen = false) {
  const body = element('div', undefined, 'card-body');
  body.append(...children);
  return disclosure(key, [element('h2', title), element('span', meta ?? '', 'panel-meta')], body,
    { className: 'card panel', defaultOpen });
}

function outputBlock(text, focusKey, label = 'Command output') {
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
function reconcile(container, items, { key, sig = item => JSON.stringify(item), build, update }) {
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
function preserveFocus(update) {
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

function tickClocks() {
  const now = Date.now();
  for (const node of document.querySelectorAll('[data-relative]')) {
    setText(node, (node.dataset.prefix ?? '') + relativeTime(node.dataset.relative, now));
  }
  for (const node of document.querySelectorAll('[data-duration-start]')) {
    const end = node.dataset.durationEnd ? Date.parse(node.dataset.durationEnd) : now;
    setText(node, formatDuration(end - Date.parse(node.dataset.durationStart)));
  }
}

function announce(text) {
  if (announcer.textContent !== text) announcer.textContent = text;
}

function uiFor(id) {
  let ui = state.ui.get(id);
  if (!ui) state.ui.set(id, ui = { open: new Map(), stick: true, scrollY: 0 });
  return ui;
}

/* ---------- Sidebar ---------- */

function visibleRuns() {
  const query = state.query.trim().toLowerCase();
  return state.runs.filter(run => (state.filter === 'all' || run.status === state.filter) &&
    (!query || [run.objective, run.cwdName, providerLabel(run.provider), run.status]
      .some(value => String(value ?? '').toLowerCase().includes(query))));
}

function StatusPill(status, large = false) {
  return element('span', statusLabel(status), `badge ${statusClass(status)}${large ? ' large' : ''}`);
}

function RunCard() {
  const item = element('li');
  const link = element('a', undefined, 'run-card');
  const top = element('div', undefined, 'run-card-top');
  top.append(element('span'), element('span', undefined, 'provider-label'));
  const meta = element('div', undefined, 'run-card-meta');
  meta.append(element('span', undefined, 'run-card-folder'), element('time', undefined, 'run-card-time'));
  link.append(top, element('span', undefined, 'run-card-objective'), meta);
  item.append(link);
  return item;
}

function updateRunCard(item, run) {
  const link = item.firstElementChild;
  const [top, objective, meta] = link.children;
  link.href = '#' + run.id;
  link.dataset.runId = run.id;
  link.dataset.focusKey = 'run:' + run.id;
  link.title = run.objective ?? '';
  link.tabIndex = run.id === state.rovingId ? 0 : -1;
  if (run.id === state.selectedId) link.setAttribute('aria-current', 'page');
  else link.removeAttribute('aria-current');
  top.firstElementChild.replaceWith(StatusPill(run.status));
  setText(top.lastElementChild, providerLabel(run.provider));
  setText(objective, run.objective ?? '');
  const [folder, time] = meta.children;
  setText(folder, run.cwdName || '—');
  folder.title = run.cwdName ?? '';
  time.dateTime = run.updatedAt ?? '';
  time.dataset.relative = run.updatedAt ?? '';
  setText(time, relativeTime(run.updatedAt));
  return item;
}

function renderSidebar() {
  const runs = visibleRuns();
  for (const chip of filters.querySelectorAll('.chip')) {
    const filter = chip.dataset.filter;
    const count = filter === 'all' ? state.runs.length : state.runs.filter(run => run.status === filter).length;
    setText(chip.querySelector('.chip-count'), state.loaded ? String(count) : '');
    chip.setAttribute('aria-pressed', String(filter === state.filter));
  }
  setText(runCount, runs.length === state.runs.length ? String(runs.length) : `${runs.length} of ${state.runs.length}`);
  const ids = runs.map(run => run.id);
  if (!ids.includes(state.rovingId)) state.rovingId = ids.includes(state.selectedId) ? state.selectedId : ids[0] ?? null;
  preserveFocus(() => reconcile(runList, runs, {
    key: run => run.id,
    sig: run => JSON.stringify([run, run.id === state.selectedId, run.id === state.rovingId]),
    build: run => updateRunCard(RunCard(), run),
    update: updateRunCard,
  }));
  let message = '';
  if (state.loaded && !state.runs.length) message = 'No runs yet.';
  else if (state.loaded && !runs.length) {
    message = state.query.trim()
      ? `No runs match “${state.query.trim()}”${state.filter === 'all' ? '' : ' in ' + statusLabel(state.filter).toLowerCase()}.`
      : `No ${statusLabel(state.filter).toLowerCase()} runs.`;
  }
  setText(runsEmpty, message);
  runsEmpty.hidden = !message;
}

function setRoving(id) {
  state.rovingId = id;
  for (const link of runList.querySelectorAll('.run-card')) link.tabIndex = link.dataset.runId === id ? 0 : -1;
}

runList.addEventListener('keydown', event => {
  const card = event.target.closest('.run-card');
  if (!card) return;
  const cards = [...runList.querySelectorAll('.run-card')];
  const index = cards.indexOf(card);
  let next;
  if (event.key === 'ArrowDown') next = cards[Math.min(index + 1, cards.length - 1)];
  else if (event.key === 'ArrowUp') next = cards[Math.max(index - 1, 0)];
  else if (event.key === 'Home') next = cards[0];
  else if (event.key === 'End') next = cards.at(-1);
  else if (event.key === ' ') { event.preventDefault(); card.click(); return; }
  else return;
  event.preventDefault();
  setRoving(next.dataset.runId);
  next.focus();
});
runList.addEventListener('focusin', event => {
  const card = event.target.closest('.run-card');
  if (card && card.dataset.runId !== state.rovingId) setRoving(card.dataset.runId);
});
runList.addEventListener('click', event => {
  const card = event.target.closest('.run-card');
  if (card && card.dataset.runId === requestedId()) setDrawer(false);
});

search.addEventListener('input', () => {
  state.query = search.value;
  renderSidebar();
});
filters.addEventListener('click', event => {
  const chip = event.target.closest('.chip');
  if (!chip) return;
  state.filter = chip.dataset.filter;
  renderSidebar();
});

/* ---------- Drawer (narrow screens) ---------- */

const narrow = window.matchMedia('(max-width: 860px)');

function setDrawer(open, { focus = false } = {}) {
  const wasOpen = sidebar.classList.contains('open');
  sidebar.classList.toggle('open', open);
  sidebarToggle.setAttribute('aria-expanded', String(open));
  setText(sidebarToggle.querySelector('.visually-hidden'), open ? 'Hide runs' : 'Show runs');
  backdrop.hidden = !open;
  if (open && focus) (runList.querySelector('.run-card[tabindex="0"]') ?? search).focus();
  if (!open && wasOpen && narrow.matches && sidebar.contains(document.activeElement)) sidebarToggle.focus();
}

sidebarToggle.addEventListener('click', () => setDrawer(!sidebar.classList.contains('open'), { focus: true }));
backdrop.addEventListener('click', () => setDrawer(false));
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && sidebar.classList.contains('open')) {
    setDrawer(false);
    sidebarToggle.focus();
  }
});
narrow.addEventListener('change', () => { if (!narrow.matches) setDrawer(false); });

$('skip-link').addEventListener('click', event => {
  event.preventDefault();
  setDrawer(false);
  main.focus();
});

/* ---------- Detail components ---------- */

function RunHeader({ objective, provider, cwd, status, startedAt }) {
  const header = element('header', undefined, 'run-header');
  const meta = element('div', undefined, 'run-header-meta');
  meta.append(StatusPill(status, true), element('span', providerLabel(provider), 'provider-chip'));
  if (startedAt) meta.append(glyph('·', 'sep'), relativeTimeNode(startedAt, 'Started '));
  const title = element('h1', objective ?? '');
  title.id = 'run-title';
  title.tabIndex = -1;
  header.append(meta, title);
  if ((objective ?? '').length > 220 || (objective ?? '').includes('\n')) {
    const full = element('p', objective, 'preserve');
    full.tabIndex = 0; // scrollable, so keyboard users need to reach it
    full.dataset.focusKey = 'objective-text';
    full.setAttribute('aria-label', 'Full objective');
    header.append(disclosure('objective', ['Show full objective'], full, { className: 'disclosure objective-full' }));
  }
  const path = element('p', undefined, 'cwd');
  path.append(hidden('Project folder: '), document.createTextNode(cwd ?? ''));
  path.title = cwd ?? '';
  header.append(path);
  return header;
}

function Callout({ status, explanation, id }) {
  const tone = status === 'blocked' ? 'danger' : status === 'interrupted' ? 'warning' : 'info';
  const box = element('div', undefined, 'callout ' + tone);
  const text = element('div');
  const heading = { blocked: 'Run blocked', interrupted: 'Run interrupted' }[status] ?? 'Note';
  text.append(element('strong', heading), element('p', explanation || 'No explanation was recorded.', 'preserve'));
  if (status === 'blocked' || status === 'interrupted') {
    const hint = element('p', 'Resume with ');
    hint.append(element('code', `agent-hive resume ${id}`));
    text.append(hint);
  }
  box.append(glyph('!', 'callout-icon'), text);
  return box;
}

function statsData(run) {
  const events = run.events ?? [];
  const results = run.results ?? [];
  const passedCount = results.filter(passed).length;
  const files = new Set((run.components ?? []).flatMap(component => component.files ?? []));
  return {
    start: events[0]?.at ?? null,
    end: run.status === 'running' ? null : events.at(-1)?.at ?? run.updatedAt ?? null,
    passed: passedCount,
    failed: results.length - passedCount,
    checks: results.length,
    files: run.components?.length ? files.size : null,
    attempts: run.attempts ?? 0,
    maxAttempts: run.maxAttempts ?? null,
  };
}

function StatTile(label, value, sub) {
  const tile = element('li', undefined, 'card stat');
  const valueNode = element('div', undefined, 'stat-value');
  valueNode.append(...[value].flat());
  tile.append(element('div', label, 'stat-label'), valueNode);
  if (sub) tile.append(element('div', sub, 'stat-sub'));
  return tile;
}

function StatsBar(data) {
  const list = element('ul', undefined, 'stats');
  list.setAttribute('aria-label', 'Run summary');
  const duration = element('span', '—');
  if (data.start) {
    duration.dataset.durationStart = data.start;
    if (data.end) duration.dataset.durationEnd = data.end;
    const end = data.end ? Date.parse(data.end) : Date.now();
    duration.textContent = formatDuration(end - Date.parse(data.start));
  }
  let checks = '—';
  if (data.checks) {
    const good = element('span', undefined, 'good');
    good.append(glyph('✓ '), String(data.passed), hidden(' passed'));
    const bad = element('span', undefined, 'bad');
    bad.append(glyph('✗ '), String(data.failed), hidden(' failed'));
    checks = [good, bad];
  }
  list.append(
    StatTile('Duration', duration, data.start ? (data.end ? 'Total' : 'Live') : null),
    StatTile('Checks', checks, data.checks ? `${data.checks} run` : 'None yet'),
    StatTile('Files changed', data.files === null ? '—' : String(data.files)),
    StatTile('Retries', data.attempts ? String(Math.max(data.attempts - 1, 0)) : '—',
      data.attempts ? `Attempt ${data.attempts}${data.maxAttempts ? ' of ' + data.maxAttempts : ''}` : null),
  );
  return list;
}

function Stepper(run) {
  const list = element('ol', undefined, 'card stepper');
  list.setAttribute('aria-label', 'Progress');
  STAGES.forEach(([stage, label], index) => {
    const status = stageState(run, stage);
    const item = element('li', undefined, 'step ' + status);
    const mark = { done: '✓', failed: '✗' }[status] ?? String(index + 1);
    const stateText = { done: 'Done', failed: 'Failed', pending: 'Pending', current: run.status === 'queued' ? 'Queued' : 'In progress' }[status];
    if (status === 'current' || status === 'failed') item.setAttribute('aria-current', 'step');
    item.append(glyph(mark, 'step-dot'), element('span', label), element('span', stateText, 'step-state'));
    list.append(item);
  });
  return list;
}

function CheckItem({ result, index, prefix }) {
  const ok = passed(result);
  const key = `${prefix}check:${index}:${commandText(result.command)}`;
  const item = element('li', undefined, 'check-item');
  item.append(disclosure(key, [
    element('span', ok ? '✓ Pass' : '✗ Fail', 'badge ' + (ok ? 'pass' : 'fail')),
    element('code', commandText(result.command), 'check-command'),
    element('span', `exit ${result.code ?? '?'}`, 'check-code'),
  ], outputBlock(result.output, 'out:' + key)));
  return item;
}

function checkList(results, prefix) {
  const list = element('ol', undefined, 'check-list');
  reconcileChecks(list, results, prefix);
  return list;
}

function reconcileChecks(list, results, prefix) {
  reconcile(list, sortChecks(results).map(entry => ({ ...entry, prefix })), {
    key: entry => `${entry.index}:${commandText(entry.result.command)}`,
    build: CheckItem,
  });
}

function checksSummary({ results }) {
  const failed = results.filter(result => !passed(result)).length;
  return results.length ? `${results.length - failed} passed · ${failed} failed` : '';
}

function ChecksCard(data) {
  const card = element('section', undefined, 'card checks');
  card.setAttribute('aria-labelledby', 'checks-heading');
  const head = element('div', undefined, 'card-head');
  const heading = element('h2', 'Checks');
  heading.id = 'checks-heading';
  head.append(heading, element('span', '', 'panel-meta'));
  card.append(head, element('div', undefined, 'checks-body'));
  return updateChecksCard(card, data);
}

function updateChecksCard(card, data) {
  setText(card.querySelector('.panel-meta'), checksSummary(data));
  const body = card.querySelector('.checks-body');
  if (!data.results.length) {
    body.replaceChildren(element('p', data.verifying ? 'Checks are running…' : 'No checks yet.', 'empty-note'));
    return card;
  }
  let list = body.querySelector('.check-list');
  if (!list) { list = element('ol', undefined, 'check-list'); body.replaceChildren(list); }
  reconcileChecks(list, data.results, `a${data.attempts}:`);
  return card;
}

function VerdictCard({ review, criteria, stale }) {
  const kind = review ? (review.passed ? 'passed' : 'changes') : 'pending';
  const card = element('section', undefined, 'card verdict ' + kind);
  card.setAttribute('aria-labelledby', 'verdict-heading');
  const head = element('div', undefined, 'card-head');
  const title = element('div', undefined, 'verdict-title');
  const heading = element('h2', { passed: 'Passed', changes: 'Changes requested', pending: 'Awaiting review' }[kind]);
  heading.id = 'verdict-heading';
  const label = element('div');
  label.append(element('div', 'Review verdict', 'stat-label'), heading);
  title.append(glyph({ passed: '✓', changes: '✗', pending: '…' }[kind], 'verdict-icon'), label);
  head.append(title);
  const body = element('div', undefined, 'card-body');
  if (stale) body.append(element('p', 'From the previous attempt. A new review is pending.', 'card-note'));
  if (review?.summary) body.append(element('p', review.summary, 'verdict-summary preserve'));

  const items = review
    ? (review.evidence ?? []).map((item, index) => ({
      text: item.criterion ?? criteria[index] ?? `Criterion ${index + 1}`,
      status: item.passed ? 'met' : 'unmet', evidence: item.evidence,
    }))
    : criteria.map(text => ({ text, status: 'pending' }));
  if (items.length) {
    const met = items.filter(item => item.status === 'met').length;
    head.append(element('span', review ? `${met} of ${items.length} met` : `${items.length} criteria`, 'panel-meta'));
    const list = element('ol', undefined, 'criteria');
    list.setAttribute('aria-label', 'Acceptance criteria');
    items.forEach((item, index) => {
      const row = element('li', undefined, 'criterion ' + item.status);
      const prefix = { met: 'Met: ', unmet: 'Not met: ', pending: 'Pending: ' }[item.status];
      const text = [hidden(prefix), document.createTextNode(item.text)];
      row.append(glyph({ met: '✓', unmet: '✗', pending: '' }[item.status], 'criterion-mark'));
      if (item.evidence) {
        row.append(disclosure('criterion:' + index, text, element('p', item.evidence, 'evidence preserve')));
      } else {
        const plain = element('div', undefined, 'criterion-text');
        plain.append(...text);
        row.append(plain);
      }
      list.append(row);
    });
    body.append(element('h3', 'Acceptance criteria', 'subhead'), list);
  }
  card.append(head, body);
  return card;
}

function PlanPanel({ steps, skills }) {
  const list = element('ol', undefined, 'steps');
  list.append(...steps.map(step => element('li', step)));
  const children = [list];
  if (skills.length) {
    const tags = element('div', undefined, 'tags');
    tags.append(...skills.map(skill => element('span', skill.replaceAll('-', ' '), 'tag')));
    children.push(element('h3', 'Planned skills', 'subhead'), tags);
  }
  return panel('panel:plan', 'Plan', `${steps.length} step${steps.length === 1 ? '' : 's'}`, children);
}

function teamData(run) {
  return {
    assignments: run.assignments ?? [],
    findings: run.specialistFindings ?? [],
    skillUsage: run.skillUsage ?? [],
    specialistSkills: run.plan?.specialistSkills ?? {},
    running: run.status === 'running',
  };
}

function Member({ key, name, initial, role, assignment, findings, findingsState, skills }) {
  const item = element('li', undefined, 'member');
  const body = element('div', undefined, 'member-body');
  if (role) body.append(element('p', role, 'card-note'));
  if (assignment !== undefined) body.append(element('div', 'Assignment', 'label'), element('p', assignment, 'preserve'));
  if (findingsState) {
    body.append(element('div', 'Findings', 'label'),
      findings ? element('p', findings, 'preserve') : element('p', findingsState, 'card-note'));
  }
  body.append(element('div', 'Skills received', 'label'));
  if (skills.length) {
    const tags = element('div', undefined, 'tags');
    tags.append(...skills.map(skill => element('span', skill.replaceAll('-', ' '), 'tag')));
    body.append(tags);
  } else body.append(element('p', 'None', 'card-note'));
  const status = findingsState ? (findings ? 'Findings ready' : findingsState) : `${skills.length} skill${skills.length === 1 ? '' : 's'}`;
  item.append(disclosure(key, [glyph(initial, 'member-avatar'), element('span', name, 'member-name'),
    element('span', status, 'panel-meta')], body));
  return item;
}

function TeamPanel(data) {
  const roleSkills = role => data.skillUsage.filter(item => item.role === role && !item.assignment).flatMap(item => item.skills ?? []);
  const members = [];
  for (const role of ['plan', 'implement', 'review']) {
    const skills = roleSkills(role);
    if (role === 'implement' || skills.length) {
      members.push({ key: 'team:@' + role, name: ROLE_NAMES[role], initial: ROLE_NAMES[role][0], skills,
        role: { plan: 'Breaks the objective into steps and criteria.', implement: 'Writes the change in your working tree.', review: 'Independently checks the result against the criteria.' }[role] });
    }
  }
  const findings = new Map();
  for (const item of data.findings) {
    if (!findings.has(item.assignment)) findings.set(item.assignment, []);
    findings.get(item.assignment).push(item.findings);
  }
  const keys = uniqueKeys(data.assignments);
  data.assignments.forEach((assignment, index) => {
    const planned = Object.hasOwn(data.specialistSkills, assignment) ? data.specialistSkills[assignment] : [];
    const used = data.skillUsage.find(item => item.assignment === assignment)?.skills;
    const skills = Array.isArray(used) ? used : Array.isArray(planned) ? planned : [];
    members.push({
      key: 'team:' + keys[index], name: shortName(assignment), initial: ([...shortName(assignment).trim()][0] ?? 'S').toUpperCase(), assignment, skills,
      findings: findings.get(assignment)?.shift(), findingsState: data.running ? 'Findings pending' : 'No findings recorded',
    });
  });
  const list = element('ul', undefined, 'team');
  list.append(...members.map(Member));
  return panel('panel:team', 'Engineering team', `${members.length} worker${members.length === 1 ? '' : 's'}`, [list]);
}

function DiffView(text) {
  const lines = parseDiffLines(text);
  const wrap = element('div');
  const files = diffFiles(lines);
  if (files.length) {
    const list = element('ul', undefined, 'diff-files');
    list.setAttribute('aria-label', 'Files in diff');
    for (const file of files) {
      const row = element('li');
      row.append(element('span', file.name, 'name'), element('span', `+${file.add}`, 'add'), element('span', `−${file.del}`, 'del'));
      list.append(row);
    }
    wrap.append(list);
  }
  const pre = element('pre', undefined, 'diff');
  pre.tabIndex = 0;
  pre.dataset.focusKey = 'diff';
  pre.setAttribute('aria-label', 'Working tree diff');
  for (const { line, kind } of lines.slice(0, MAX_DIFF_LINES)) {
    pre.append(element('span', line || ' ', 'diff-line ' + kind));
  }
  wrap.append(pre);
  if (lines.length > MAX_DIFF_LINES) wrap.append(element('p', `Showing the first ${MAX_DIFF_LINES} of ${lines.length} lines.`, 'card-note'));
  return wrap;
}

function ChangesPanel({ components, changes, implementation }) {
  const files = new Set(components.flatMap(component => component.files ?? []));
  const children = [];
  if (components.length) {
    const list = element('ul', undefined, 'components');
    for (const component of components) {
      const item = element('li', undefined, 'component');
      item.append(element('h3', component.name), element('p', component.summary ?? '', 'card-note preserve'));
      if (component.files?.length) {
        const fileList = element('ul', undefined, 'file-list');
        fileList.setAttribute('aria-label', 'Files');
        fileList.append(...component.files.map(file => element('li', file)));
        item.append(fileList);
      }
      list.append(item);
    }
    children.push(list);
  }
  if (implementation) {
    children.push(disclosure('changes:notes', ['Implementation notes'], element('p', implementation, 'preserve')));
  }
  if (changes) {
    children.push(disclosure('changes:diff', ['Working tree and diff'], DiffView(changes), { defaultOpen: true }));
  }
  const meta = components.length ? `${files.size} file${files.size === 1 ? '' : 's'}` : '';
  return panel('panel:changes', 'Changed components', meta, children, true);
}

function AttemptsPanel({ attempts }) {
  const list = element('ul', undefined, 'attempt-list');
  for (const attempt of attempts) {
    const item = element('li');
    const body = element('div');
    body.append(element('p', attempt.review?.summary ?? '', 'preserve card-note'), checkList(attempt.results ?? [], `attempt:${attempt.attempt}:`));
    const ok = attempt.review?.passed;
    item.append(disclosure('attempt:' + attempt.attempt, [element('span', `Attempt ${attempt.attempt}`),
      element('span', ok ? 'Passed' : 'Changes requested', 'badge ' + (ok ? 'pass' : 'fail'))], body));
    list.append(item);
  }
  return panel('panel:attempts', 'Previous attempts', String(attempts.length), [list]);
}

function BaselinePanel({ baseline }) {
  return panel('panel:baseline', 'Working tree at start', '', [outputBlock(baseline, 'out:baseline', 'Working tree at start')]);
}

function eventKind(event) {
  if (/^(failed|blocked|error|interrupted)/i.test(event.message)) return 'failure';
  if (/^(passed|completed)/i.test(event.message)) return 'success';
  return 'neutral';
}

function EventItem(event) {
  const kind = eventKind(event);
  const item = element('li', undefined, 'event ' + kind);
  const badge = element('span', undefined, 'event-icon');
  badge.append(icon(kind === 'neutral' ? event.stage : kind));
  const content = element('div');
  const head = element('div', undefined, 'event-head');
  const date = new Date(event.at);
  const sameDay = date.toDateString() === new Date().toDateString();
  const time = element('time', sameDay ? date.toLocaleTimeString() : date.toLocaleString());
  time.dateTime = event.at;
  head.append(time, element('span', STAGES.find(([key]) => key === event.stage)?.[1] ?? event.stage ?? '', 'event-stage'));
  content.append(head, element('p', event.message, 'event-message'));
  item.append(badge, content);
  return item;
}

function Timeline(data) {
  const card = element('section', undefined, 'card timeline-card');
  card.setAttribute('aria-labelledby', 'timeline-heading');
  const head = element('div', undefined, 'card-head');
  const heading = element('h2', 'Activity');
  heading.id = 'timeline-heading';
  head.append(heading, element('span', '', 'panel-meta'));
  const list = element('ol', undefined, 'timeline');
  list.tabIndex = 0;
  list.dataset.focusKey = 'timeline';
  list.setAttribute('aria-label', 'Event timeline');
  list.addEventListener('scroll', () => {
    uiFor(data.id).stick = list.scrollTop + list.clientHeight >= list.scrollHeight - 24;
  }, { passive: true });
  card.append(head, list);
  updateTimeline(card, data, true);
  return card;
}

function updateTimeline(card, data, initial = false) {
  const list = card.querySelector('.timeline');
  const ui = uiFor(data.id);
  setText(card.querySelector('.panel-meta'), `${data.events.length} event${data.events.length === 1 ? '' : 's'}`);
  let anchor = null;
  if (!initial && !ui.stick) {
    anchor = [...list.children].find(node => node.offsetTop + node.offsetHeight > list.scrollTop) ?? null;
  }
  const anchorOffset = anchor ? anchor.offsetTop - list.scrollTop : 0;
  const seen = new Map();
  reconcile(list, data.events.map(event => {
    const count = (seen.get(event.at) ?? 0) + 1;
    seen.set(event.at, count);
    return { event, key: `${event.at}|${count}` };
  }), { key: entry => entry.key, sig: entry => JSON.stringify(entry.event), build: entry => EventItem(entry.event) });
  // Stick to the newest entry while running (or on first render); otherwise keep the user's place.
  const stickToEnd = initial || (ui.stick && data.running);
  requestAnimationFrame(() => {
    if (stickToEnd) list.scrollTop = list.scrollHeight;
    else if (anchor?.isConnected) list.scrollTop = anchor.offsetTop - anchorOffset;
  });
  return card;
}

/* ---------- States ---------- */

function hiveArt() {
  const svg = document.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('viewBox', '0 0 40 40');
  svg.setAttribute('class', 'state-art');
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('focusable', 'false');
  for (const [d, className] of [['M20 2L35.6 11V29L20 38L4.4 29V11Z', 'logo-hex'], ['M20 12L27 16V24L20 28L13 24V16Z', 'inner']]) {
    const path = document.createElementNS(SVG_NS, 'path');
    path.setAttribute('d', d);
    path.setAttribute('class', className);
    svg.append(path);
  }
  return svg;
}

function EmptyState() {
  const box = element('section', undefined, 'state');
  box.append(hiveArt(), element('h1', 'No runs yet'),
    element('p', 'The hive is quiet. Start a run from your terminal or coding agent and it will appear here automatically.'),
    element('code', 'agent-hive run "Describe your change"'));
  return box;
}

function ErrorState() {
  const box = element('section', undefined, 'state');
  const retry = element('button', 'Try again', 'button');
  retry.type = 'button';
  retry.addEventListener('click', () => refresh());
  box.append(hiveArt(), element('h1', 'Can’t reach the dashboard server'),
    element('p', 'Check that agent-hive ui is still running. This page retries automatically.'), retry);
  return box;
}

function NotFoundState(id) {
  const box = element('section', undefined, 'state');
  box.append(hiveArt(), element('h1', 'Run not found'),
    element('p', `No run with ID “${id.length > 80 ? id.slice(0, 77) + '…' : id}” exists in this data directory.`));
  if (state.runs.length) {
    const link = element('a', 'Open the latest run', 'button');
    link.href = '#' + state.runs[0].id;
    box.append(link);
  }
  return box;
}

function showState(key, build) {
  if (view.dataset.state === key) return;
  if (state.detail) uiFor(state.detail.id).scrollY = window.scrollY;
  state.detail = null;
  view.dataset.state = key;
  preserveFocus(() => view.replaceChildren(build()));
  document.title = 'Agent Hive';
}

/* ---------- Detail rendering ---------- */

function region(key, data, build, update) {
  return { key, data, build, update };
}

const regionOptions = {
  key: item => item.key,
  sig: item => JSON.stringify(item.data),
  build: item => item.build(item.data),
  update: (node, item) => item.update ? item.update(node, item.data) : item.build(item.data),
};

function detailRegions(run) {
  const results = run.results ?? [];
  const top = [region('header', {
    objective: run.objective, provider: run.provider, cwd: run.cwd, status: run.status, startedAt: run.events?.[0]?.at,
  }, RunHeader)];
  if (run.explanation || run.status === 'blocked' || run.status === 'interrupted') {
    top.push(region('callout', { status: run.status, explanation: run.explanation, id: run.id }, Callout));
  }
  top.push(region('stats', statsData(run), StatsBar), region('stepper', { status: run.status, stage: run.stage }, Stepper));

  const body = [region('checks', {
    results, attempts: run.attempts ?? 0, verifying: run.status === 'running' && run.stage === 'verify',
  }, ChecksCard, updateChecksCard)];
  if (run.review || run.plan) {
    body.push(region('verdict', {
      review: run.review ?? null, criteria: run.plan?.criteria ?? [],
      stale: Boolean(run.review) && run.status === 'running' && run.stage !== 'review',
    }, VerdictCard));
  }
  if (run.components?.length || run.changes || run.implementation) {
    body.push(region('changes', { components: run.components ?? [], changes: run.changes ?? '', implementation: run.implementation ?? '' }, ChangesPanel));
  }
  if (run.plan) body.push(region('plan', { steps: run.plan.steps ?? [], skills: run.plan.skills ?? [] }, PlanPanel));
  if (run.plan || run.assignments?.length) body.push(region('team', teamData(run), TeamPanel));
  const previous = (run.history ?? []).filter(attempt => attempt.attempt !== run.attempts);
  if (previous.length) body.push(region('attempts', { attempts: previous }, AttemptsPanel));
  if (run.baseline) body.push(region('baseline', { baseline: run.baseline }, BaselinePanel));

  const side = [region('timeline', { id: run.id, running: run.status === 'running', events: run.events ?? [] }, Timeline, updateTimeline)];
  return { top, body, side };
}

function DetailShell(id) {
  const root = element('article', undefined, 'run-view');
  root.dataset.runId = id;
  root.setAttribute('aria-labelledby', 'run-title');
  const top = element('div', undefined, 'detail-top');
  const grid = element('div', undefined, 'detail-grid');
  grid.append(element('div', undefined, 'detail-main'), element('div', undefined, 'detail-side'));
  root.append(top, grid);
  return root;
}

// The region (or focused element) nearest the top of the viewport, so updates above it don't shift the page.
function captureAnchor(root) {
  const active = document.activeElement;
  if (active && active !== document.body && root.contains(active)) return { focused: true, top: active.getBoundingClientRect().top };
  const header = document.querySelector('.topbar')?.getBoundingClientRect().bottom ?? 0;
  for (const node of root.querySelectorAll('[data-rkey]')) {
    const rect = node.getBoundingClientRect();
    if (rect.bottom > header) return { node, key: node.dataset.rkey, parent: node.parentElement, top: rect.top };
  }
  return null;
}

function restoreAnchor(anchor) {
  if (!anchor) return;
  let node = anchor.focused ? document.activeElement : anchor.node;
  if (!anchor.focused && !node.isConnected) node = [...anchor.parent.children].find(child => child.dataset.rkey === anchor.key);
  if (!node?.isConnected) return;
  const delta = node.getBoundingClientRect().top - anchor.top;
  if (Math.abs(delta) > 1) window.scrollBy(0, delta);
}

// Scrollable blocks (check output, diff, full objective) carry a stable data-focus-key.
// When a changed region is rebuilt, its replacement takes over the old block's scroll offsets.
// O(keyed elements) and only runs when the run's data actually changed.
function captureInnerScroll(root) {
  const saved = new Map();
  for (const node of root.querySelectorAll('[data-focus-key]')) {
    if (node.scrollTop || node.scrollLeft) saved.set(node.dataset.focusKey, { node, top: node.scrollTop, left: node.scrollLeft });
  }
  return saved;
}

function restoreInnerScroll(root, saved) {
  if (!saved.size) return;
  for (const node of root.querySelectorAll('[data-focus-key]')) {
    const entry = saved.get(node.dataset.focusKey);
    if (!entry || entry.node === node) continue; // surviving nodes keep their own scroll
    node.scrollTop = entry.top;
    node.scrollLeft = entry.left;
  }
}

function renderDetail(run, version) {
  let root = view.firstElementChild;
  const same = view.dataset.state === 'detail' && root?.dataset.runId === run.id;
  const previousStatus = state.detail?.id === run.id ? state.detail.status : null;
  if (!same) {
    if (state.detail) uiFor(state.detail.id).scrollY = window.scrollY;
    root = DetailShell(run.id);
    view.dataset.state = 'detail';
    preserveFocus(() => view.replaceChildren(root));
  }
  activeUi = uiFor(run.id);
  const regions = detailRegions(run);
  const anchor = same ? captureAnchor(root) : null;
  const innerScroll = same ? captureInnerScroll(root) : new Map();
  preserveFocus(() => {
    reconcile(root.querySelector('.detail-top'), regions.top, regionOptions);
    reconcile(root.querySelector('.detail-main'), regions.body, regionOptions);
    reconcile(root.querySelector('.detail-side'), regions.side, regionOptions);
  });
  restoreInnerScroll(root, innerScroll);
  if (same) restoreAnchor(anchor);
  else window.scrollTo(0, activeUi.scrollY);
  activeUi = null;
  if (previousStatus && previousStatus !== run.status) announce(`Run ${statusLabel(run.status).toLowerCase()}`);
  state.detail = { id: run.id, version, status: run.status };
  const objective = String(run.objective ?? '');
  document.title = `${statusLabel(run.status)} · ${objective.length > 48 ? objective.slice(0, 47) + '…' : objective} — Agent Hive`;
}

// Remember open/closed panels per run; 'toggle' does not bubble, so listen in the capture phase.
view.addEventListener('toggle', event => {
  const details = event.target;
  const id = details.closest?.('[data-run-id]')?.dataset.runId;
  if (details instanceof HTMLDetailsElement && details.dataset.key && id) uiFor(id).open.set(details.dataset.key, details.open);
}, true);

/* ---------- Data loading ---------- */

async function fetchJson(url) {
  const response = await fetch(url, { headers: { Accept: 'application/json' } });
  if (!response.ok) throw new Error(`Server responded ${response.status}`);
  return response.json();
}

function requestedId() {
  try {
    const id = decodeURIComponent(location.hash.slice(1));
    return id === 'main' ? '' : id;
  } catch {
    return location.hash.slice(1);
  }
}

function showFailure() {
  // Nothing good rendered yet: show the full error state. Otherwise keep the last good content.
  if (!view.dataset.state || view.dataset.state === 'error') { showState('error', ErrorState); return; }
  setText(banner, 'Lost connection to the dashboard server. Showing the last update; retrying automatically.');
}

function clearFailure() {
  if (banner.textContent) {
    banner.textContent = '';
    announce('Reconnected to the dashboard server');
  }
}

async function load() {
  tickClocks();
  const requested = requestedId();
  let runs;
  try {
    runs = await fetchJson('/api/runs');
  } catch {
    showFailure();
    return;
  }
  const firstLoad = !state.loaded;
  state.runs = Array.isArray(runs) ? runs : [];
  state.loaded = true;
  let id = null;
  if (requested) id = state.runs.some(run => run.id === requested) ? requested : null;
  else if (state.runs.some(run => run.id === state.selectedId)) id = state.selectedId;
  else id = (visibleRuns()[0] ?? state.runs[0])?.id ?? null;
  state.selectedId = id;
  renderSidebar();
  if (firstLoad) runList.querySelector('[aria-current="page"]')?.scrollIntoView({ block: 'nearest' });

  if (!state.runs.length) { clearFailure(); showState('empty', EmptyState); return; }
  if (!id) { clearFailure(); showState('missing:' + requested, () => NotFoundState(requested)); return; }

  let run;
  try {
    run = await fetchJson('/api/runs/' + encodeURIComponent(id));
  } catch {
    showFailure();
    return;
  }
  if (requestedId() !== requested) return; // selection changed mid-flight; the queued refresh handles it
  clearFailure();
  const version = JSON.stringify(run);
  if (view.dataset.state === 'detail' && state.detail?.id === run.id && state.detail.version === version) {
    tickClocks();
    return;
  }
  renderDetail(run, version);
  tickClocks();
}

let inFlight = false;
let queued = false;

async function refresh() {
  if (inFlight) { queued = true; return; }
  inFlight = true;
  try {
    await load();
  } finally {
    inFlight = false;
    if (queued) { queued = false; refresh(); }
  }
}

window.addEventListener('hashchange', () => {
  setDrawer(false);
  refresh();
});
refresh();
setInterval(refresh, POLL_MS);
